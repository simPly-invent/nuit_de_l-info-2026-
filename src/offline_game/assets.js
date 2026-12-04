// ------------------------------------------------------------------
// assets.js : précharge les fichiers du jeu stockés dans la base, tant qu'on a du réseau.
//
// Le jeu marche sans rien télécharger (sprites dessinés dans sprites.js).
// Mais l'équipe peut déposer dans le bucket Supabase « jeu » :
//   - sprites.png  + sprites.json  { "loco-1": { "x": 0, "y": 0, "w": 16, "h": 16 }, ... }
//     → chaque sprite découpé remplace celui d'origine (mêmes noms que dans sprites.js)
//   - n'importe quel autre fichier (sons, images…) : il est mis en cache lui aussi.
//
// Au démarrage du site, prechargerAssetsJeu() liste le bucket et copie chaque fichier
// dans le cache du navigateur (Cache Storage). Quand la connexion tombe, le jeu lit
// ces copies : rien ne passe par le réseau.
// ------------------------------------------------------------------

import { supabase } from '../supabase.js'
import { appliquerPlanche } from './sprites.js'

const BUCKET = 'jeu'
const CACHE = 'jeu-hors-ligne-v1'
const CLE_LISTE = 'jeu-hors-ligne-assets' // nom → adresse, gardé entre deux visites

const cacheDisponible = () => typeof caches !== 'undefined' && window.isSecureContext

function lireListe() {
  try {
    return JSON.parse(localStorage.getItem(CLE_LISTE)) || {}
  } catch {
    return {}
  }
}

/** Liste le bucket « jeu » et met chaque fichier en cache. Silencieux en cas d'échec (le jeu a ses sprites). */
export async function prechargerAssetsJeu() {
  if (!supabase || !cacheDisponible() || !navigator.onLine) return
  try {
    const { data: fichiers, error } = await supabase.storage.from(BUCKET).list('', { limit: 100 })
    if (error || !fichiers?.length) return
    const cache = await caches.open(CACHE)
    const liste = {}
    await Promise.all(
      fichiers
        .filter((f) => f.id) // les dossiers n'ont pas d'id
        .map(async (f) => {
          const base = supabase.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl
          // La date de mise à jour dans l'adresse : un fichier remplacé dans le bucket est retéléchargé
          const url = `${base}?v=${encodeURIComponent(f.updated_at || '')}`
          liste[f.name] = url
          if (!(await cache.match(url))) await cache.add(url)
        }),
    )
    // On oublie les anciennes versions
    const gardees = new Set(Object.values(liste))
    for (const requete of await cache.keys()) if (!gardees.has(requete.url)) await cache.delete(requete)
    localStorage.setItem(CLE_LISTE, JSON.stringify(liste))
  } catch (e) {
    console.info('Jeu hors ligne : préchargement des assets ignoré', e)
  }
}

/** Le fichier `nom` depuis le cache (jamais le réseau), ou null. */
export async function lireAsset(nom) {
  if (!cacheDisponible()) return null
  const url = lireListe()[nom]
  if (!url) return null
  const reponse = await caches.match(url, { cacheName: CACHE })
  return reponse ? reponse.blob() : null
}

/** Applique la planche de sprites de la base si elle a été préchargée. */
export async function appliquerSpritesDeLaBase() {
  try {
    const [png, json] = await Promise.all([lireAsset('sprites.png'), lireAsset('sprites.json')])
    if (!png || !json) return false
    const decoupage = JSON.parse(await json.text())
    const planche = await createImageBitmap(png)
    appliquerPlanche(planche, decoupage)
    return true
  } catch (e) {
    console.info('Jeu hors ligne : planche de la base illisible, sprites d’origine gardés', e)
    return false
  }
}
