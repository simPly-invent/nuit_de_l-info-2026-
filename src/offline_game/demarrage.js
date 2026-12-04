// ------------------------------------------------------------------
// demarrage.js : tout ce qu'il faut faire au lancement du site pour que le jeu
// hors ligne soit prêt AVANT que le réseau lâche. Appelé une fois par main.js.
// ------------------------------------------------------------------

import { installerSurveillanceReseau } from './connexion.js'
import { prechargerAssetsJeu, appliquerSpritesDeLaBase } from './assets.js'
import { construireAtlas } from './sprites.js'
import { verifierPlan } from './labyrinthe.js'

const quandLibre = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 500))

export function preparerJeuHorsLigne() {
  // 1. Surveille le réseau tout de suite (avant les premières requêtes vers la base)
  installerSurveillanceReseau()

  if (import.meta.env.DEV) {
    const problemes = verifierPlan()
    if (problemes.length) console.warn('Jeu hors ligne : plan du labyrinthe à corriger', problemes)
  }

  quandLibre(async () => {
    // 2. Prépare les sprites (planche de la base si elle est déjà en cache, sinon ceux du code)
    if (!(await appliquerSpritesDeLaBase())) construireAtlas()
    // 3. Met à jour le cache avec les fichiers du bucket « jeu », pour la prochaine coupure
    await prechargerAssetsJeu()
  })

  // 4. Service worker : le site lui-même s'ouvre sans réseau (production seulement)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try {
        const base = import.meta.env.BASE_URL
        const inscription = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base })
        await navigator.serviceWorker.ready
        // Les fichiers déjà chargés par cette page (JS, CSS, polices) vont dans le cache
        const urls = [location.href, ...performance.getEntriesByType('resource').map((r) => r.name)]
        ;(inscription.active || navigator.serviceWorker.controller)?.postMessage({ type: 'precharger', urls })
      } catch (e) {
        console.info('Service worker non installé', e)
      }
    })
  }
}
