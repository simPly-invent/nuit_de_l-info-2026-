// ------------------------------------------------------------------
// connexion.js : surveille le réseau et ouvre le jeu dès qu'il lâche.
//
// Le jeu s'ouvre quand :
//   - le navigateur passe hors ligne (événement « offline », ou déjà hors ligne au chargement) ;
//   - une requête vers la base (Supabase) échoue : plus de réseau, ou erreur HTTP 5xx ;
//   - n'importe quelle requête reçoit 502, 503 ou 504 (serveur en panne) ;
//   - le « battement » (toutes les 4 s, onglet visible) ne joint plus Internet : route de santé
//     de Supabase, ou à défaut une adresse publique 204. Le site servi en local répond toujours,
//     même Wi-Fi coupé : c'est pour ça qu'on interroge un serveur extérieur ;
//   - le Wi-Fi change (navigator.connection) ou une requête échoue : on vérifie aussitôt.
//     Exemple : l'API locale (npm run api) éteinte en dev n'ouvre PAS le jeu (Internet répond).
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
// Sans Supabase, on teste Internet avec une adresse publique « 204 » (réponse vide, aucune donnée envoyée).
// Remplaçable par VITE_PING_URL dans .env.
const PING_EXTERNE = import.meta.env.VITE_PING_URL || 'https://www.gstatic.com/generate_204'
const INTERVALLE_BATTEMENT = 4000 // ms entre deux vérifications, site ouvert
let fetchOrigine = null
let surveillance = 0
let battement = 0
// Messages de diagnostic dans la console : en dev, ou en ligne après
// localStorage.setItem('jeu-hors-ligne-debug', '1') puis rechargement de la page
const debug = (() => {
  try {
    return import.meta.env.DEV || localStorage.getItem('jeu-hors-ligne-debug') === '1'
  } catch {
    return import.meta.env.DEV
  }
})()
const journal = (...m) => debug && console.info('%c[jeu hors ligne]', 'color:#f2b33d', new Date().toLocaleTimeString(), ...m)

export function ouvrirJeu(cause = 'Hors ligne') {
  journal('ouverture du jeu :', cause)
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

/**
 * Internet (et la base) répond-il ? Le site servi en local (localhost) répond toujours,
 * même Wi-Fi coupé : il faut donc interroger un serveur extérieur.
 * Avec Supabase : sa route de santé (une 5xx = base en panne). Sinon : PING_EXTERNE.
 */
async function internetJoignable() {
  if (!navigator.onLine) return false
  const delai = AbortSignal.timeout?.(4000)
  try {
    if (URL_BASE) {
      const r = await fetchOrigine(`${URL_BASE}/auth/v1/health`, { cache: 'no-store', headers: { apikey: CLE_BASE }, signal: delai })
      return r.status < 500
    }
    // no-cors : la réponse est opaque, mais si elle arrive, Internet marche
    await fetchOrigine(`${PING_EXTERNE}?t=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: delai })
    return true
  } catch (e) {
    journal('test de connexion en échec :', e?.name, e?.message)
    return false
  }
}

async function toutRepond() {
  return (await siteJoignable()) && (await internetJoignable())
}

const causeCoupure = () => (navigator.onLine && URL_BASE ? 'Base injoignable' : 'Hors ligne')

// Vérifie tout de suite, et ouvre le jeu si ça ne répond plus
let verificationEnCours = false
async function verifierMaintenant() {
  if (reseau.jeuOuvert || verificationEnCours) return
  verificationEnCours = true
  try {
    const ok = await internetJoignable()
    journal('vérification :', ok ? 'Internet répond' : 'Internet ne répond pas', `(navigator.onLine = ${navigator.onLine})`)
    if (!ok) ouvrirJeu(causeCoupure())
  } finally {
    verificationEnCours = false
  }
}

// Battement de cœur : tant que le site est ouvert (et visible), on vérifie la connexion régulièrement
function demarrerBattement() {
  clearInterval(battement)
  battement = setInterval(() => {
    if (document.hidden) journal('onglet caché : pas de vérification')
    else verifierMaintenant()
  }, INTERVALLE_BATTEMENT)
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
      if (erreur?.name !== 'AbortError' && erreur?.name !== 'TimeoutError') {
        if (versLaBase(url)) ouvrirJeu('Base injoignable')
        else verifierMaintenant()
      }
      throw erreur
    }
    if ([502, 503, 504].includes(reponse.status) || (versLaBase(url) && reponse.status >= 500)) {
      ouvrirJeu(`Erreur ${reponse.status}`)
    }
    return reponse
  }

  journal('surveillance installée, test :', URL_BASE ? 'santé Supabase' : PING_EXTERNE)
  window.addEventListener('offline', () => {
    journal('événement offline reçu')
    reseau.enLigne = false
    ouvrirJeu('Hors ligne')
  })
  window.addEventListener('online', async () => {
    reseau.enLigne = await toutRepond()
  })

  // Wi-Fi coupé / changé : Chrome et Edge le signalent ici, on vérifie aussitôt
  navigator.connection?.addEventListener?.('change', () => {
    journal('changement de réseau signalé par le navigateur')
    verifierMaintenant()
  })
  document.addEventListener('visibilitychange', () => !document.hidden && verifierMaintenant())
  demarrerBattement()

  if (!navigator.onLine) ouvrirJeu('Hors ligne')
  if (new URLSearchParams(location.search).has('jeu')) ouvrirJeu('Mode test')
  window.lancerJeuHorsLigne = () => ouvrirJeu('Mode test')
}
