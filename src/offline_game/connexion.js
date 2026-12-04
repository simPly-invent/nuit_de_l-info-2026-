// ------------------------------------------------------------------
// connexion.js : surveille le réseau et ouvre le jeu dès qu'il lâche.
//
// Le jeu s'ouvre quand :
//   - le navigateur passe hors ligne (événement « offline », ou déjà hors ligne au chargement) ;
//   - une requête vers la base (Supabase) échoue : plus de réseau, ou erreur HTTP 5xx ;
//   - n'importe quelle requête reçoit 502, 503 ou 504 (serveur en panne) ;
//   - une autre requête échoue ET le site lui-même ne répond plus (vérifié par un « ping »).
//     Exemple : l'API locale (npm run api) éteinte en dev n'ouvre PAS le jeu.
// Pour tester : ajouter ?jeu à l'adresse, ou taper lancerJeuHorsLigne() dans la console.
//
// Pendant la partie, on revérifie le réseau toutes les 5 s : un bandeau propose
// de reprendre la visite quand il revient (sans couper la partie).
// ------------------------------------------------------------------

import { reactive } from 'vue'

export const reseau = reactive({
  jeuOuvert: false,
  enLigne: typeof navigator === 'undefined' ? true : navigator.onLine,
  cause: '', // texte court affiché dans le jeu : « Hors ligne », « Erreur 503 »…
})

const URL_BASE = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const CLE_BASE = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
const PING = `${import.meta.env.BASE_URL}favicon.svg`
let fetchOrigine = null
let surveillance = 0

export function ouvrirJeu(cause = 'Hors ligne') {
  reseau.cause = cause
  reseau.enLigne = false
  if (reseau.jeuOuvert) return
  reseau.jeuOuvert = true
  document.exitPointerLock?.() // libère la souris si on était dans un wagon
  demarrerSurveillance()
}

export function fermerJeu() {
  reseau.jeuOuvert = false
  clearInterval(surveillance)
}

/** Le site répond-il encore ? (requête sans cache vers un petit fichier du site) */
export async function siteJoignable() {
  if (!navigator.onLine) return false
  try {
    const r = await fetchOrigine(`${PING}?ping=${Date.now()}`, { cache: 'no-store' })
    return r.ok
  } catch {
    return false
  }
}

/** La base répond-elle ? (petite requête de santé de Supabase) */
async function baseJoignable() {
  if (!URL_BASE) return true
  try {
    const r = await fetchOrigine(`${URL_BASE}/auth/v1/health`, { cache: 'no-store', headers: { apikey: CLE_BASE } })
    return r.ok
  } catch {
    return false
  }
}

async function toutRepond() {
  return (await siteJoignable()) && (await baseJoignable())
}

function demarrerSurveillance() {
  clearInterval(surveillance)
  surveillance = setInterval(async () => {
    reseau.enLigne = await toutRepond()
  }, 5000)
}

function versLaBase(url) {
  return URL_BASE && url.startsWith(URL_BASE)
}

/** À appeler une fois au démarrage (main.js). */
export function installerSurveillanceReseau() {
  if (fetchOrigine) return
  fetchOrigine = window.fetch.bind(window)

  // Toutes les requêtes du site passent par fetch (Supabase aussi) : on regarde leurs réponses
  window.fetch = async (...args) => {
    const requete = args[0]
    const url = typeof requete === 'string' ? requete : requete?.url || String(requete)
    let reponse
    try {
      reponse = await fetchOrigine(...args)
    } catch (erreur) {
      if (erreur?.name !== 'AbortError') {
        if (versLaBase(url)) ouvrirJeu('Base injoignable')
        else siteJoignable().then((ok) => !ok && ouvrirJeu('Hors ligne'))
      }
      throw erreur
    }
    if ([502, 503, 504].includes(reponse.status) || (versLaBase(url) && reponse.status >= 500)) {
      ouvrirJeu(`Erreur ${reponse.status}`)
    }
    return reponse
  }

  window.addEventListener('offline', () => {
    reseau.enLigne = false
    ouvrirJeu('Hors ligne')
  })
  window.addEventListener('online', async () => {
    reseau.enLigne = await toutRepond()
  })

  if (!navigator.onLine) ouvrirJeu('Hors ligne')
  if (new URLSearchParams(location.search).has('jeu')) ouvrirJeu('Mode test')
  window.lancerJeuHorsLigne = () => ouvrirJeu('Mode test')
}
