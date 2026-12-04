<script setup>
import { TresCanvas } from '@tresjs/core'
import { PointerLockControls } from '@tresjs/cientos'
import WagonDecor from './WagonDecor.vue'
import DecorFenetres from './DecorFenetres.vue'
import EclairageWagon from './EclairageWagon.vue'
import { estSousMarin } from '../voyage.js'
import ObjetExpose from './ObjetExpose.vue'
import Visiteur from './Visiteur.vue'

defineProps({
  wagon: { type: Object, required: true }, // { modele, conducteur, objets }
  actif: { type: Boolean, default: false },
  tactile: { type: Boolean, default: false },
  directions: { type: Set, default: () => new Set() },
  entree: { type: String, default: 'debut' }, // 'debut', 'arriere' ou 'fond' (voir Visiteur.vue)
})
const emit = defineEmits(['verrou', 'cible', 'clic', 'porte', 'tunnel', 'frontiere'])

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
      :cle-wagon="wagon.id"
      :entree="entree"
      @cible="emit('cible', $event)"
      @clic="emit('clic', $event)"
      @porte="emit('porte', $event)"
    />

    <!-- Lumières du wagon : elles baissent dans le tunnel -->
    <EclairageWagon />

    <WagonDecor :url="wagon.modele" />
    <!-- Paysage qui défile derrière les fenêtres ; dès 2027, le tunnel est en verre, sous l'eau.
         La scène reste la même d'un wagon à l'autre : le paysage n'est refait qu'en passant de la terre à la mer -->
    <DecorFenetres
      :key="estSousMarin(wagon) ? 'sous-marin' : 'terre'"
      :sous-marin="estSousMarin(wagon)"
      @tunnel="emit('tunnel', $event)"
      @frontiere="emit('frontiere')"
    />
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
