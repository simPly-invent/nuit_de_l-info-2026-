<script setup>
import { AmbientLight, Color, Group, MathUtils, PointLight } from 'three'
import { useLoop, useTres } from '@tresjs/core'
import { trajet } from '../voyage.js'

// Lumières du wagon (à placer dans <TresCanvas>). Elles suivent trajet.nuit (DecorFenetres.vue) :
// au jour, une lumière ambiante blanche et franche ; dans le tunnel, le wagon s'assombrit,
// l'ambiance devient bleutée et les lampes du plafond, plus chaudes, prennent le relais.
const JOUR = { ambiance: 1.2, lampes: 7, exposition: 1, couleurAmbiance: new Color('#ffffff'), couleurLampes: new Color('#efe6d3') }
const NUIT = { ambiance: 0.3, lampes: 10, exposition: 0.85, couleurAmbiance: new Color('#7f8fb8'), couleurLampes: new Color('#ffbe73') }

const groupe = new Group()
const ambiance = new AmbientLight(JOUR.couleurAmbiance, JOUR.ambiance)
groupe.add(ambiance)
const lampes = [-6, 0, 6].map((x) => {
  const lampe = new PointLight(JOUR.couleurLampes, JOUR.lampes, 12)
  lampe.position.set(x, 2.2, 0)
  groupe.add(lampe)
  return lampe
})

const { renderer } = useTres()
let nuit = 0 // suit trajet.nuit en douceur : les yeux s'habituent
const { onBeforeRender } = useLoop()
onBeforeRender(({ delta }) => {
  nuit += (trajet.nuit - nuit) * Math.min(1, delta * 3)
  ambiance.intensity = MathUtils.lerp(JOUR.ambiance, NUIT.ambiance, nuit)
  ambiance.color.lerpColors(JOUR.couleurAmbiance, NUIT.couleurAmbiance, nuit)
  for (const lampe of lampes) {
    lampe.intensity = MathUtils.lerp(JOUR.lampes, NUIT.lampes, nuit)
    lampe.color.lerpColors(JOUR.couleurLampes, NUIT.couleurLampes, nuit)
  }
  renderer.toneMappingExposure = MathUtils.lerp(JOUR.exposition, NUIT.exposition, nuit)
})
</script>

<template>
  <primitive :object="groupe" />
</template>
