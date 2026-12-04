<script setup>
// Affiche le modèle 3D d'une innovation (voir innovations3d.js), à mettre dans un <TresCanvas>.
// Utilisation : <ObjetInnovation nom="Boson de Higgs" :position="[0, 1, 0]" />
// Le modèle fait environ 1 m de haut, sa base est à y = 0 : le poser sur un socle ou sur le sol.
import { onUnmounted } from 'vue'
import { useLoop } from '@tresjs/core'
import { creerInnovation, libererInnovation } from './innovations3d.js'

const props = defineProps({
  nom: { type: String, required: true }, // nom de l'innovation, reconnu par mots-clés
  position: { type: Array, default: () => [0, 0, 0] },
  tourne: { type: Boolean, default: true }, // rotation lente sur lui-même
})

const innovation = creerInnovation(props.nom) // null si le nom n'est pas reconnu

let temps = Math.random() * 10
const { onBeforeRender } = useLoop()
onBeforeRender(({ delta }) => {
  if (!innovation) return
  temps += delta
  if (props.tourne) innovation.rotation.y += delta * 0.35
  innovation.userData.anime?.(temps)
})

onUnmounted(() => libererInnovation(innovation))
</script>

<template>
  <TresGroup v-if="innovation" :position="position">
    <primitive :object="innovation" />
  </TresGroup>
</template>
