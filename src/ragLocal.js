// RAG qui tourne entièrement dans le navigateur : pas de serveur, il marche aussi sur le site déployé.
// Il réutilise l'index du RAG Python de l'équipe (data/processed, construit par src/indexing) et fait la même
// recherche BM25 que src/searching/searcher.py (mêmes mots, mêmes scores, 5 morceaux). Différences :
// - pas de recherche par vecteurs (il faudrait télécharger le modèle d'embeddings dans le navigateur) ;
// - au lieu de faire rédiger la réponse par Qwen (trop lourd pour un navigateur), le chef de bord répond
//   avec les phrases les plus pertinentes des morceaux trouvés, et cite sa source.

const NB_MORCEAUX = 5 // comme Searcher.search(query, 5) dans src/__main__.py
const SEUIL = 2.5 // score BM25 minimal du meilleur morceau (questions hors sujet : moins de 2) : en dessous, le chef de bord ne sait pas
const REPONSE_MIN = 160 // caractères : réponse trop courte → on ajoute la phrase suivante

// Découpage en mots de bm25s.tokenize (bibliothèque utilisée par le RAG Python) : minuscules, mots d'au moins
// 2 lettres, sans ses mots vides anglais
const MOTS_VIDES = new Set(
  'a an and are as at be but by for if in into is it no not of on or such that the their then there these they this to was will with'.split(' '),
)
export function mots(texte) {
  return (texte.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) || []).filter((m) => !MOTS_VIDES.has(m))
}

let index = null
const charger = () => (index ??= import('./ragIndex.js').then((m) => m.chargerIndex()))

/** Scores BM25 de chaque morceau pour ces mots, comme bm25s (matrice des scores précalculés, une colonne par mot) */
function scorer(ids, { nbDocs, scores, docs, debuts }) {
  const total = new Float32Array(nbDocs)
  for (const id of ids) for (let j = debuts[id]; j < debuts[id + 1]; j++) total[docs[j]] += scores[j]
  return total
}

const phrases = (texte) =>
  texte
    .split(/\n+/)
    .flatMap((ligne) => ligne.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/))
    .map((p) => p.trim())
    .filter((p) => p.length > 40 && /[.!]["”)]?$/.test(p)) // des affirmations : pas les titres, intertitres ni questions

/** { texte, source } : les phrases qui répondent le mieux à la question (en anglais), ou null si rien ne correspond */
export async function chercherReponse(question) {
  const idx = await charger()
  const termes = [...new Set(mots(question))].filter((m) => m in idx.vocabulaire)
  if (!termes.length) return null
  const ids = termes.map((m) => idx.vocabulaire[m])
  const scores = scorer(ids, idx)
  const classes = [...scores.keys()]
    .sort((a, b) => scores[b] - scores[a])
    .slice(0, NB_MORCEAUX)
    .filter((i) => scores[i] > 0)
  if (!classes.length || scores[classes[0]] < SEUIL) return null

  // Poids d'un mot : rare dans le corpus = important (idf de BM25, d'après le nombre de morceaux qui le contiennent)
  const poids = Object.fromEntries(
    termes.map((m, k) => {
      const df = idx.debuts[ids[k] + 1] - idx.debuts[ids[k]]
      return [m, Math.log(1 + (idx.nbDocs - df + 0.5) / (df + 0.5))]
    }),
  )
  // La meilleure phrase : celle qui contient le plus de mots importants de la question (les morceaux les mieux
  // classés comptent plus)
  let meilleure = null
  classes.forEach((numero, rang) => {
    const liste = phrases(idx.morceaux[numero])
    liste.forEach((phrase, i) => {
      const presents = new Set(mots(phrase))
      const score = termes.reduce((s, m) => s + (presents.has(m) ? poids[m] : 0), 0) * (1 - rang * 0.15)
      if (score > 0 && (!meilleure || score > meilleure.score)) meilleure = { score, liste, i, numero }
    })
  })
  if (!meilleure) return null
  let texte = meilleure.liste[meilleure.i]
  const suivante = meilleure.liste[meilleure.i + 1]
  if (texte.length < REPONSE_MIN && suivante) texte += ` ${suivante}`
  const source = idx.morceaux[meilleure.numero].split('\n').find((l) => l.trim())?.trim() || ''
  return { texte, source }
}

// --- Traduction (le même service gratuit que le RAG Python, via la bibliothèque translate) ---

export async function traduire(texte, de, vers) {
  if (de === vers || !texte) return texte
  // Le service accepte 500 caractères par demande : on traduit phrase par phrase
  const morceaux = texte.match(/[^.!?]+[.!?]*\s*/g) || [texte]
  const traduits = await Promise.all(
    morceaux.map(async (m) => {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(m.trim().slice(0, 480))}&langpair=${de}|${vers}`
      const reponse = await fetch(url, { signal: AbortSignal.timeout(8000) })
      const donnees = await reponse.json()
      if (donnees.responseStatus !== 200) throw new Error(donnees.responseDetails)
      return donnees.responseData.translatedText
    }),
  )
  return traduits.join(' ')
}
