<script setup>
import { shallowRef } from 'vue'
import { chargerModele } from '../modeles.js'

// Affiche le .glb si on arrive à le charger, sinon le contenu de secours (le <slot>)
const props = defineProps({
  url: { type: String, default: null },
})

const emit = defineEmits(['charge']) // le modèle chargé (scène three.js), pour le retoucher

const modele = shallowRef(null)

if (props.url) {
  chargerModele(props.url)
    .then((scene) => {
      emit('charge', scene)
      modele.value = scene
    })
    .catch(() => console.warn(`Modèle 3D introuvable, forme de secours affichée : ${props.url}`))
}
</script>

<template>
  <primitive v-if="modele" :object="modele" />
  <slot v-else />
</template>
