<script setup>
import ModeleOuForme from './ModeleOuForme.vue'

// Le conducteur en 3D (modèle Blender), à placer dans <TresCanvas>
defineProps({
  url: { type: String, default: null },
})
</script>

<template>
  <!-- Près de l'entrée, tourné vers le visiteur (un modèle .glb regarde vers +z ; -2.2 rad le tourne vers l'entrée) -->
  <TresGroup :position="[-6, 0, 1.8]" :rotation="[0, -2.2, 0]">
    <ModeleOuForme :url="url">
      <!-- Silhouette de secours : corps, tête, casquette -->
      <TresMesh :position="[0, 0.75, 0]">
        <TresCylinderGeometry :args="[0.22, 0.28, 1.5, 16]" />
        <TresMeshStandardMaterial color="#1e4a38" />
      </TresMesh>
      <TresMesh :position="[0, 1.68, 0]">
        <TresSphereGeometry :args="[0.18, 16, 16]" />
        <TresMeshStandardMaterial color="#efe6d3" />
      </TresMesh>
      <TresMesh :position="[0, 1.86, 0]">
        <TresCylinderGeometry :args="[0.2, 0.2, 0.08, 16]" />
        <TresMeshStandardMaterial color="#1b1b18" />
      </TresMesh>
    </ModeleOuForme>
  </TresGroup>
</template>
