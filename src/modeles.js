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

/** Le modèle prêt à afficher. Une copie neuve à chaque appel : chaque wagon a la sienne. */
export async function chargerModele(url) {
  const contenu = await telecharger(url)
  const gltf = await new GLTFLoader().parseAsync(contenu, LoaderUtils.extractUrlBase(url))
  return gltf.scene
}

/** Télécharge à l'avance tous les modèles d'un wagon, sans les afficher. Ne lance jamais d'erreur. */
export function prechargerWagon(wagon) {
  const urls = [wagon.modele, wagon.conducteur, ...wagon.objets.map((objet) => objet.modele)]
  return Promise.allSettled(urls.filter(Boolean).map(telecharger))
}
