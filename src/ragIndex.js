// L'index BM25 construit par le RAG Python de l'équipe (`uv run python -m src index`, voir src/indexing/indexing.py),
// lu tel quel : les morceaux de texte (corpus.jsonl), le vocabulaire et la matrice des scores (fichiers .npy de bm25s).
// Chargé seulement à la première question posée au chef de bord (import dynamique dans ragLocal.js).
import corpus from '../data/processed/BM25_index/corpus.jsonl?raw'
import vocabulaire from '../data/processed/BM25_index/vocab.index.json'
import parametres from '../data/processed/BM25_index/params.index.json'
import urlScores from '../data/processed/BM25_index/data.csc.index.npy?url'
import urlDocs from '../data/processed/BM25_index/indices.csc.index.npy?url'
import urlDebuts from '../data/processed/BM25_index/indptr.csc.index.npy?url'

/** Un tableau numpy (.npy : float32, int32 ou int64) → Float32Array / Int32Array (les int64 de bm25s tiennent en int32) */
async function lireNpy(url) {
  const octets = await (await fetch(url)).arrayBuffer()
  const vue = new DataView(octets)
  const version = vue.getUint8(6)
  const longueurEntete = version === 1 ? vue.getUint16(8, true) : vue.getUint32(8, true)
  const debut = (version === 1 ? 10 : 12) + longueurEntete
  const entete = new TextDecoder().decode(new Uint8Array(octets, 0, debut))
  const donnees = octets.slice(debut)
  if (entete.includes("'<f4'")) return new Float32Array(donnees)
  if (entete.includes("'<i4'")) return new Int32Array(donnees)
  if (entete.includes("'<i8'")) return Int32Array.from(new BigInt64Array(donnees), Number)
  throw new Error(`Format numpy non prévu : ${entete}`)
}

export async function chargerIndex() {
  const [scores, docs, debuts] = await Promise.all([lireNpy(urlScores), lireNpy(urlDocs), lireNpy(urlDebuts)])
  const morceaux = corpus
    .split('\n')
    .filter((ligne) => ligne.trim())
    .map((ligne) => JSON.parse(ligne).text.replace(/^﻿/, ''))
  return { morceaux, vocabulaire, nbDocs: parametres.num_docs, scores, docs, debuts }
}
