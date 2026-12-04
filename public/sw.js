// ------------------------------------------------------------------
// sw.js : service worker. Garde une copie du site dans le navigateur pour qu'il
// s'ouvre même sans réseau ; l'appli voit alors que la base ne répond pas et
// lance le jeu hors ligne (src/offline_game/).
//
// - pages (navigation) : réseau d'abord, copie en cache si le réseau lâche ;
// - fichiers construits (/assets/…, noms avec empreinte) : cache d'abord ;
// - autres fichiers du site : copie en cache tout de suite, mise à jour en arrière-plan.
// Les requêtes vers d'autres sites (Supabase…) ne sont pas touchées.
// Enregistré par main.js, en production seulement (en dev il gênerait Vite).
// ------------------------------------------------------------------

const CACHE = 'musee-train-v1' // changer le numéro pour vider les anciennes copies
const RACINE = new URL('./', self.location).href // index.html (marche aussi sous /nuit_de_l-info-2026-/)

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([RACINE, new URL('favicon.svg', RACINE).href]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c.startsWith('musee-train-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  )
})

// main.js envoie la liste des fichiers déjà chargés par la page : on les met en cache d'un coup
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'precharger') return
  const memeSite = (event.data.urls || []).filter((u) => u.startsWith(self.location.origin))
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(memeSite.map((u) => cache.add(u).catch(() => {})))))
})

self.addEventListener('fetch', (event) => {
  const requete = event.request
  if (requete.method !== 'GET') return
  const url = new URL(requete.url)
  if (url.origin !== self.location.origin) return
  if (url.searchParams.has('ping')) return // test de connexion : toujours le vrai réseau

  if (requete.mode === 'navigate') {
    event.respondWith(
      fetch(requete)
        .then((reponse) => {
          if (reponse.ok) {
            const copie = reponse.clone()
            caches.open(CACHE).then((cache) => cache.put(RACINE, copie))
          }
          return reponse
        })
        .catch(() => caches.match(RACINE, { ignoreVary: true })),
    )
    return
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(caches.match(requete, { ignoreVary: true }).then((copie) => copie || chercherEtGarder(requete)))
    return
  }

  event.respondWith(
    caches.match(requete, { ignoreVary: true }).then((copie) => {
      const frais = chercherEtGarder(requete).catch(() => copie)
      return copie || frais
    }),
  )
})

function chercherEtGarder(requete) {
  return fetch(requete).then((reponse) => {
    if (reponse.ok) {
      const copie = reponse.clone()
      caches.open(CACHE).then((cache) => cache.put(requete, copie))
    }
    return reponse
  })
}
