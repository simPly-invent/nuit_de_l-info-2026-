// Téléchargement des modèles 3D (.glb), gardés en mémoire pour ne les télécharger qu'une fois.
// Sert à précharger le wagon suivant pendant qu'on visite le wagon actuel.

import { LoaderUtils } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// adresse du .glb → promesse de son contenu
const fichiers = new Map()

function telecharger(url) {
  if (!fichiers.has(url)) {
    const promesse = fetch(url).then((reponse) => {
      if (!reponse.ok) throw new Error(`Modèle introuvable (${reponse.status}) : ${url}`)
      return reponse.arrayBuffer()
    })
    promesse.catch(() => fichiers.delete(url)) // en cas d'échec, on retentera plus tard
    fichiers.set(url, promesse)
  }
  return fichiers.get(url)
}

async function decoder(url) {
  const contenu = await telecharger(url)
  const gltf = await new GLTFLoader().parseAsync(contenu, LoaderUtils.extractUrlBase(url))
  return gltf.scene
}

// Décors de wagon déjà décodés à l'avance (adresse → promesse de la scène) : en passant la porte,
// le décor du wagon voisin s'affiche sans attente. Chacun ne sert qu'une fois (une scène = un seul endroit).
const decorsPrets = new Map()

/** Le modèle prêt à afficher. Une copie neuve à chaque appel : chaque wagon a la sienne. */
export function chargerModele(url) {
  const pret = decorsPrets.get(url)
  if (pret) {
    decorsPrets.delete(url)
    return pret
  }
  return decoder(url)
}

/**
 * Télécharge à l'avance tous les modèles d'un wagon, sans les afficher. Ne lance jamais d'erreur.
 * preparerDecor : décode aussi son décor (le plus lourd), pour un wagon voisin où l'on va peut-être entrer.
 */
export function prechargerWagon(wagon, { preparerDecor = false } = {}) {
  if (preparerDecor && wagon.modele && !decorsPrets.has(wagon.modele)) {
    const scene = decoder(wagon.modele)
    scene.catch(() => decorsPrets.delete(wagon.modele))
    decorsPrets.set(wagon.modele, scene)
  }
  const urls = [wagon.modele, wagon.conducteur, ...wagon.objets.map((objet) => objet.modele)]
  return Promise.allSettled(urls.filter(Boolean).map(telecharger))
}
