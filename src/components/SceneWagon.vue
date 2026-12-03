<script setup>
import { TresCanvas } from '@tresjs/core'
import { PointerLockControls } from '@tresjs/cientos'
import WagonDecor from './WagonDecor.vue'
import ObjetExpose from './ObjetExpose.vue'
import Conducteur from './Conducteur.vue'
import Visiteur from './Visiteur.vue'

defineProps({
  wagon: { type: Object, required: true }, // { modele, conducteur, objets }
  actif: { type: Boolean, default: false },
  tactile: { type: Boolean, default: false },
  directions: { type: Set, default: () => new Set() },
})
const emit = defineEmits(['verrou', 'cible', 'clic'])

// Zones cliquables (invisibles) devant les portes : x = 10 → wagon suivant, x = -10 → précédent
const PORTES = [
  { id: 'suivant', x: 9.85 },
  { id: 'precedent', x: -9.85 },
]
</script>

<template>
  <TresCanvas clear-color="#1b1b18">
    <!-- Œil du visiteur : près de la porte arrière, tourné vers le fond du wagon (+x) -->
    <TresPerspectiveCamera :position="[-8.5, 1.6, 0]" :rotation="[0, -Math.PI / 2, 0]" :fov="70" />

    <!-- Souris : un clic sur la scène la capture ; @is-lock prévient quand elle est capturée/libérée -->
    <PointerLockControls v-if="!tactile" make-default @is-lock="emit('verrou', $event)" />
    <Visiteur
      :actif="actif"
      :tactile="tactile"
      :directions="directions"
      @cible="emit('cible', $event)"
      @clic="emit('clic', $event)"
    />

    <TresAmbientLight :intensity="1.2" />
    <TresPointLight v-for="x in [-6, 0, 6]" :key="x" :position="[x, 2.2, 0]" :intensity="7" :distance="12" color="#efe6d3" />

    <WagonDecor :url="wagon.modele" />
    <Conducteur :url="wagon.conducteur" />
    <ObjetExpose v-for="objet in wagon.objets" :key="objet.id" :objet="objet" />

    <TresMesh
      v-for="porte in PORTES"
      :key="porte.id"
      :position="[porte.x, 1.1, 0]"
      :user-data="{ cible: { type: 'porte', id: porte.id, portee: 3 } }"
    >
      <TresBoxGeometry :args="[0.1, 2.2, 1.2]" />
      <!-- Matière invisible : la zone ne se voit pas mais le viseur la détecte -->
      <TresMeshBasicMaterial :visible="false" />
    </TresMesh>
  </TresCanvas>
</template>
