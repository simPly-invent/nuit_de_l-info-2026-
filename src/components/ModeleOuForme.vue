<script setup>
import { shallowRef, watch } from 'vue'
import { chargerModele } from '../modeles.js'

// Affiche le .glb si on arrive à le charger, sinon le contenu de secours (le <slot>).
// Si l'adresse change (on passe dans un autre wagon), l'ancien modèle reste affiché jusqu'à ce que le nouveau soit prêt.
const props = defineProps({
  url: { type: String, default: null },
})

const emit = defineEmits(['charge']) // le modèle chargé (scène three.js), pour le retoucher

const modele = shallowRef(null)
let demande = 0 // numéro de la dernière adresse demandée

watch(
  () => props.url,
  (url) => {
    const numero = ++demande
    if (!url) return (modele.value = null)
    chargerModele(url)
      .then((scene) => {
        if (numero !== demande) return // une autre adresse a été demandée entre-temps
        emit('charge', scene)
        modele.value = scene
      })
      .catch(() => {
        if (numero !== demande) return
        modele.value = null
        console.warn(`Modèle 3D introuvable, forme de secours affichée : ${url}`)
      })
  },
  { immediate: true },
)
</script>

<template>
  <primitive v-if="modele" :object="modele" />
  <slot v-else />
</template>
