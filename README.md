# Musée-Train 2046

Projet Nuit de l'Info 2026 : « Le musée des réussites de l'Humanité 2006-2046 ».
Le musée est un train : on le visite en 3D, à la première personne, un wagon par époque.

## Architecture

```
backend (db, storage, ingestion) ──► api ══stream══► frontend (affichage)
```

- **frontend** : simple affichage des données envoyées par l'API, aucune logique métier
- **api** : streame le contenu des pages (SSE) depuis le backend
- **backend** : données, assets, import du contenu des sources

Pour l'instant, le front lit directement les tables `wagons`, `objets` et `sources` dans Supabase (clé publique, lecture seule) : voir [`SUPABASE.md`](SUPABASE.md).

Stack du front : Vue 3, Vite, Tailwind CSS v4, Vue Router, TresJS (3D), Supabase (données, lecture seule).

## Lancer le projet

Il faut [Node.js](https://nodejs.org) **version 22** (au minimum 20.19 : avec Node 18, le site ne démarre pas). Vérifier avec `node -v`.
Sans droits administrateur (PC de l'école…), Node 22 s'installe avec [nvm](https://github.com/nvm-sh/nvm) : `nvm install 22`.
Testé sous macOS et sous Linux (x86_64).

```bash
npm install     # une seule fois (front et back)
npm run dev     # le site : http://localhost:5173
```

Commandes du back : `npm run api` (serveur de l'API), `npm run api:test`, `npm run typecheck`, `npm run db:seed`, `npm run db:test`.

Par défaut, le site lit la base Supabase : remplir d'abord `.env` (voir « Brancher Supabase »).
Pour travailler sans base, passer `USE_MOCK` à `true` dans `src/api.js` : le site utilise alors les fausses données de `src/mock.js`.

## Pages

- `/` **La Gare** : nom du musée, bouton « Monter à bord » et tableau des départs (les 8 époques).
- `/wagon/:id` **Un wagon** en plein écran :
  - **Ordinateur :** clic sur la scène pour capturer la souris, ZQSD ou flèches pour avancer, souris pour regarder, clic quand le viseur est sur un objet pour ouvrir son billet.
  - **Écran tactile :** glisser le doigt pour regarder, flèches à l'écran pour avancer, toucher un objet pour ouvrir son billet.
  - **Changer de wagon :** s'approcher d'une porte puis cliquer ou la toucher. La porte du fond mène au wagon suivant, la porte arrière au précédent.
  - **Au clavier, sans la 3D :** le bouton « Liste des objets » donne accès aux mêmes billets et aux wagons voisins.
  - **Si la 3D n'est pas disponible** (WebGL bloqué par le navigateur ou la carte graphique) : un message remplace la scène et propose la liste des objets.
  - **Le chef de bord**, en bas à gauche (`HudConducteur.vue`) : son buste 3D animé et ses messages (accueil, objet visé, anecdotes). Un clic sur son portrait choisit son humeur : Bavard, Discret ou Silencieux (sieste).
- `/connexion` **Connexion / inscription** : le formulaire (titre, champs, bouton, liens) est fourni par l'API du back, la page l'affiche et lui envoie les champs. Lien « Se connecter » sur la Gare.
  Il faut lancer l'API à côté (`npm run api`, voir `src/api/README.md`) et remplir dans `.env` : `VITE_API_URL` (adresse de l'API, ex. `http://localhost:3000`), `FRONTEND_ORIGIN` (ex. `http://localhost:5173`) et `SUPABASE_ANON_KEY`.

## Jeu hors ligne (`src/offline_game/`)

Quand le réseau lâche (hors ligne, base injoignable, erreur HTTP 5xx), un jeu s'ouvre instantanément par-dessus le site : **Hors ligne express**, une locomotive qui composte des billets en fuyant des bugs HTTP (500, 503, 408, 404). Tout est dans le code (sprites en pixel art, sons synthétisés) : rien à télécharger au moment de la coupure.

- **Détection :** toutes les 4 s (onglet visible), et aussitôt que le Wi-Fi change, le site vérifie qu'Internet répond : route de santé de Supabase, ou à défaut `https://www.gstatic.com/generate_204` (modifiable avec `VITE_PING_URL` dans `.env`). En local, `localhost` répond même Wi-Fi coupé : c'est pour ça qu'on teste un serveur extérieur.
- **Tester :** ajouter `?jeu` à l'adresse, ou taper `lancerJeuHorsLigne()` dans la console. Ou couper le réseau (DevTools → Network → Offline).
- **Commandes :** flèches / ZQSD / WASD, P pause, M son, Échap fermer ; glisser le doigt sur mobile ; manette acceptée.
- **Sans réseau dès l'ouverture :** en production, un service worker (`public/sw.js`) garde une copie du site ; rechargé hors ligne, le site s'ouvre et lance le jeu.
- **Assets depuis la base :** les fichiers du bucket Supabase `jeu` (public) sont préchargés dans le cache du navigateur au démarrage. Une planche `sprites.png` + son découpage `sprites.json` (`{ "loco-1": { "x": 0, "y": 0, "w": 16, "h": 16 } }`, noms dans `sprites.js`) remplace les sprites d'origine.

## Brancher Supabase

1. Copier `.env.example` en `.env` et remplir `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Relancer `npm run dev`.

Le SQL des tables, la sécurité, le bucket `modeles` et les règles des modèles Blender sont dans [`SUPABASE.md`](SUPABASE.md).
⚠️ Seulement la clé **publishable** dans le front, jamais la clé secrète (`service_role`).

## À compléter par l'équipe

- **Logo** : `src/components/AppLogo.vue` (commentaire dans le fichier).
- **Modèles 3D** (wagons, objets, conducteur `conducteur.glb`) : dans le bucket Supabase `modeles`. Les règles Blender sont dans `SUPABASE.md`. Tant qu'un modèle manque, une forme simple le remplace.
- Pour tester un modèle sans Supabase (mode mock) : le mettre dans `public/modeles/` (même chemin que dans le bucket). Ce dossier reste en local : il n'est pas commité.

## Déployer sur Vercel

1. Mettre le projet sur GitHub, puis sur [vercel.com](https://vercel.com) : **Add New → Project** et choisir le dépôt.
2. Dans **Settings → Environment Variables**, ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. **Deploy**. Chaque `git push` redéploie ensuite le site.

`vercel.json` permet de recharger directement une adresse comme `/wagon/3`.

## Déployer sur GitHub Pages

Le workflow `.github/workflows/pages.yml` construit et publie le site à chaque `git push` sur `main`.

1. Sur GitHub : **Settings → Pages → Source : GitHub Actions**.
2. **Settings → Secrets and variables → Actions → New repository secret** : ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Pousser sur `main` (ou lancer le workflow à la main dans l'onglet **Actions**).

Le site est alors en ligne sur `https://simply-invent.github.io/nuit_de_l-info-2026-/`. Une copie de `index.html` en `404.html` permet de recharger directement une adresse comme `/wagon/3`.
# RAG

## Installation

Install dependencies:

```bash
uv sync
```

## Indexation

Place `.md` and `.txt` files in `data/raw/`, then run:

```bash
uv run python -m src index
```

This creates both indexes under `data/processed/`:
- `BM25_index/` for lexical retrieval
- `vector_index.npz` for dense multilingual retrieval

The first indexation downloads `intfloat/multilingual-e5-small` from Hugging Face.
Search uses the same model; its weights are cached locally after the first download.

## Search

For an english query:

```bash
uv run python -m src answer_english "your query"
```

For a french query:

```bash
uv run python -m src answer_french "your query"
```

Re-run the index command whenever the source corpus changes.
