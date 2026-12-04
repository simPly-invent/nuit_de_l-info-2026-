// Questions posées au chef de bord (ChatMascotte.vue).
//
// Par défaut, le RAG tourne dans le navigateur (ragLocal.js) : il marche partout, même sur le site déployé, sans serveur.
// Avec VITE_RAG_URL (ex. VITE_RAG_URL=/rag dans .env.local, et `uv run python -m src.serveur_rag` lancé à côté),
// les questions partent au RAG Python de l'équipe : réponses rédigées par Qwen, mais il faut que le serveur tourne.

import { t } from './voyage.js'

const SERVEUR = import.meta.env.VITE_RAG_URL?.replace(/\/$/, '')
const ATTENTE_SERVEUR = 120000 // ms : Qwen tourne sur le processeur, une réponse peut prendre du temps

/** La réponse à cette question, dans la langue du site. Lance une erreur si le RAG ne répond pas. */
export function demanderMascotte(question, langue) {
  return SERVEUR ? demanderServeur(question, langue) : demanderNavigateur(question, langue)
}

async function demanderServeur(question, langue) {
  const reponse = await fetch(`${SERVEUR}/question`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, langue }),
    signal: AbortSignal.timeout(ATTENTE_SERVEUR),
  })
  if (!reponse.ok) throw new Error(`RAG : erreur ${reponse.status}`)
  return (await reponse.json()).reponse
}

async function demanderNavigateur(question, langue) {
  const { chercherReponse, traduire } = await import('./ragLocal.js')
  // Comme answer_french dans src/__main__.py : la question est traduite en anglais (la langue des textes) pour chercher
  const enAnglais = langue === 'fr' ? await traduire(question, 'fr', 'en').catch(() => question) : question
  const trouve = await chercherReponse(enAnglais.toLowerCase())
  if (!trouve) {
    return t(
      "Hmm, je ne trouve rien là-dessus dans mes carnets de voyage. Demandez-moi plutôt une invention du train : le graphène, le boson de Higgs, les abeilles robots…",
      "Hmm, I can't find anything about that in my travel notes. Ask me about an invention on this train instead: graphene, the Higgs boson, robot bees…",
    )
  }
  const texte = langue === 'fr' ? await traduire(trouve.texte, 'en', 'fr').catch(() => trouve.texte) : trouve.texte
  return `${texte}\n\n${t('Source', 'Source')} : « ${trouve.source} »`
}
