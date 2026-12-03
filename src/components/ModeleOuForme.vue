<script setup>
import { shallowRef } from 'vue'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Affiche le .glb si on arrive à le charger, sinon le contenu de secours (le <slot>)
const props = defineProps({
  url: { type: String, default: null },
})

const modele = shallowRef(null)

if (props.url) {
  new GLTFLoader()
    .loadAsync(props.url)
    .then((gltf) => (modele.value = gltf.scene))
    .catch(() => console.warn(`Modèle 3D introuvable, forme de secours affichée : ${props.url}`))
}
</script>

<template>
  <primitive v-if="modele" :object="modele" />
  <slot v-else />
</template>
