"""Serveur HTTP du chat avec la mascotte : il répond aux questions avec le RAG (recherche + Qwen).

Lancer (depuis la racine du projet, après `uv run python -m src index` une première fois) :
    uv run python -m src.serveur_rag

POST /question  {"question": "...", "langue": "fr" | "en"}  →  {"reponse": "..."}
GET  /sante                                                  →  {"ok": true}

Le site y accède par /rag en local (proxy de vite.config.mjs), ou par VITE_RAG_URL en ligne.
Variables : RAG_PORT (8001), RAG_HOST (127.0.0.1), FRONTEND_ORIGIN (origines autorisées en CORS, séparées par des virgules).
"""

import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from translate import Translator

from .answering import Answer
from .searching import Searcher

NB_SOURCES = 5
QUESTION_MAX = 500  # caractères
ORIGINES = [o.strip() for o in os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173").split(",") if o.strip()]

# Un seul calcul à la fois : le modèle n'est pas fait pour répondre à deux questions en même temps
verrou = threading.Lock()


def repondre(question: str, langue: str) -> str:
    """Même chemin que `answer_french` / `answer_english` dans src/__main__.py."""
    question_en = Translator(from_lang="autodetect", to_lang="en").translate(question.lower())
    with verrou:
        sources = Searcher.search(question_en, NB_SOURCES)
        reponse = Answer.answer(question_en, sources).strip()
    if langue == "fr":
        reponse = Translator(to_lang="fr").translate(reponse)
    return reponse


class Gestionnaire(BaseHTTPRequestHandler):
    def _cors(self) -> None:
        origine = self.headers.get("Origin")
        if origine in ORIGINES:
            self.send_header("Access-Control-Allow-Origin", origine)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _json(self, code: int, contenu: dict) -> None:
        corps = json.dumps(contenu, ensure_ascii=False).encode()
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/sante":
            return self._json(200, {"ok": True})
        self._json(404, {"erreur": "route inconnue"})

    def do_POST(self) -> None:
        if self.path != "/question":
            return self._json(404, {"erreur": "route inconnue"})
        try:
            taille = min(int(self.headers.get("Content-Length", 0)), 10_000)
            donnees = json.loads(self.rfile.read(taille) or b"{}")
            question = str(donnees.get("question", "")).strip()[:QUESTION_MAX]
            langue = "en" if donnees.get("langue") == "en" else "fr"
        except (ValueError, TypeError):
            return self._json(400, {"erreur": "JSON invalide"})
        if not question:
            return self._json(400, {"erreur": "question vide"})
        try:
            self._json(200, {"reponse": repondre(question, langue)})
        except Exception as e:  # le chat affiche un message d'excuse, le détail reste dans la console
            print("Erreur du RAG :", repr(e))
            self._json(500, {"erreur": "le RAG n'a pas pu répondre"})


def main() -> None:
    hote = os.environ.get("RAG_HOST", "127.0.0.1")
    port = int(os.environ.get("RAG_PORT", "8001"))
    print("Chargement des modèles…")
    Answer._model()
    Searcher._embedding_model()
    print(f"Chat de la mascotte prêt : http://{hote}:{port}")
    ThreadingHTTPServer((hote, port), Gestionnaire).serve_forever()


if __name__ == "__main__":
    main()
