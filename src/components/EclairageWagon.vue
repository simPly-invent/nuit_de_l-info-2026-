<script setup>
import { AmbientLight, Color, Group, MathUtils, PointLight } from 'three'
import { useLoop, useTres } from '@tresjs/core'
import { trajet } from '../voyage.js'

// Lumières du wagon (à placer dans <TresCanvas>). Elles suivent trajet.nuit (DecorFenetres.vue) :
// au jour, une lumière ambiante blanche et franche ; dans le tunnel, le wagon s'assombrit,
// l'ambiance devient bleutée et les lampes du plafond, plus chaudes, prennent le relais.
//
// Les lampes du plafond viennent du modèle Blender : une ligne de 20 lampes « Lampe_bande_* » sous la bande
// lumineuse (voir design/wagon_origin/affiner_wagon.py). On règle leur intensité ici, sans se fier à la valeur
// exportée (convertie en candelas par Blender, beaucoup trop forte pour la scène).
// Sans modèle (wagon de secours), 3 lampes du site les remplacent.
const JOUR = { ambiance: 1.2, lampe: 1.4, secours: 7, exposition: 1, couleurAmbiance: new Color('#ffffff'), couleurLampes: new Color('#efe6d3') }
const NUIT = { ambiance: 0.3, lampe: 2, secours: 10, exposition: 0.85, couleurAmbiance: new Color('#7f8fb8'), couleurLampes: new Color('#ffbe73') }
const PORTEE = 12 // m : au-delà, une lampe n'éclaire plus

const groupe = new Group()
const ambiance = new AmbientLight(JOUR.couleurAmbiance, JOUR.ambiance)
groupe.add(ambiance)
const secours = [-6, 0, 6].map((x) => {
  const lampe = new PointLight(JOUR.couleurLampes, JOUR.secours, PORTEE)
  lampe.position.set(x, 2.2, 0)
  groupe.add(lampe)
  return lampe
})

// Les lampes du modèle, cherchées dix fois par seconde. On ne s'arrête pas une fois trouvées : la scène reste la même
// d'un wagon à l'autre (App.vue, meta.cle) et le décor du wagon suivant arrive avec ses propres lampes, encore réglées
// à la valeur exportée (des milliers de candelas : lumière saturée). Chaque recherche les remplace.
const { renderer, scene } = useTres()
let lampesModele = []
let prochaineRecherche = 0
function chercherLampes(temps) {
  if (temps < prochaineRecherche) return
  prochaineRecherche = temps + 0.1 // au plus 1/10 s de lumière trop forte à l'arrivée d'un décor
  const trouvees = []
  scene.value.traverse((o) => {
    if (o.isPointLight && o.name.startsWith('Lampe_bande_')) trouvees.push(o)
  })
  for (const lampe of trouvees) lampe.distance = PORTEE
  lampesModele = trouvees
}

function reglerLampe(lampe) {
  lampe.intensity = MathUtils.lerp(JOUR.lampe, NUIT.lampe, nuit)
  lampe.color.lerpColors(JOUR.couleurLampes, NUIT.couleurLampes, nuit)
}

let nuit = 0 // suit trajet.nuit en douceur : les yeux s'habituent
let temps = 0
const { onBeforeRender } = useLoop()
onBeforeRender(({ delta }) => {
  temps += delta
  chercherLampes(temps)
  nuit += (trajet.nuit - nuit) * Math.min(1, delta * 3)
  ambiance.intensity = MathUtils.lerp(JOUR.ambiance, NUIT.ambiance, nuit)
  ambiance.color.lerpColors(JOUR.couleurAmbiance, NUIT.couleurAmbiance, nuit)
  const avecModele = lampesModele.length > 0
  for (const lampe of secours) {
    lampe.visible = !avecModele
    lampe.intensity = MathUtils.lerp(JOUR.secours, NUIT.secours, nuit)
    lampe.color.lerpColors(JOUR.couleurLampes, NUIT.couleurLampes, nuit)
  }
  for (const lampe of lampesModele) reglerLampe(lampe)
  renderer.toneMappingExposure = MathUtils.lerp(JOUR.exposition, NUIT.exposition, nuit)
})
</script>

<template>
  <primitive :object="groupe" />
</template>
