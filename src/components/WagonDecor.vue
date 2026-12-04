<script setup>
import ModeleOuForme from './ModeleOuForme.vue'

defineProps({
  url: { type: String, default: null },
})

// Mêmes dimensions que le modèle Blender attendu (voir SUPABASE.md)
const LONGUEUR = 20
const LARGEUR = 5
const HAUTEUR = 3
const FENETRES = [-7, -2.5, 2.5, 7]
</script>

<template>
  <ModeleOuForme :url="url">
    <!-- Wagon de secours, si le modèle .glb manque -->
    <TresMesh :position="[0, -0.05, 0]">
      <TresBoxGeometry :args="[LONGUEUR, 0.1, LARGEUR]" />
      <TresMeshStandardMaterial color="#1b1b18" />
    </TresMesh>
    <TresMesh :position="[0, HAUTEUR + 0.05, 0]">
      <TresBoxGeometry :args="[LONGUEUR, 0.1, LARGEUR]" />
      <TresMeshStandardMaterial color="#efe6d3" />
    </TresMesh>

    <template v-for="cote in [-1, 1]" :key="cote">
      <!-- Paroi crème + soubassement vert -->
      <TresMesh :position="[0, HAUTEUR / 2, cote * (LARGEUR / 2 + 0.05)]">
        <TresBoxGeometry :args="[LONGUEUR, HAUTEUR, 0.1]" />
        <TresMeshStandardMaterial color="#efe6d3" />
      </TresMesh>
      <TresMesh :position="[0, 0.45, cote * (LARGEUR / 2 - 0.02)]">
        <TresBoxGeometry :args="[LONGUEUR, 0.9, 0.06]" />
        <TresMeshStandardMaterial color="#1e4a38" />
      </TresMesh>
      <!-- Fenêtres (MeshBasicMaterial : pas affectées par la lumière, elles semblent lumineuses) -->
      <TresMesh
        v-for="x in FENETRES"
        :key="x"
        :position="[x, 1.8, cote * (LARGEUR / 2 - 0.01)]"
        :rotation="[0, cote === 1 ? Math.PI : 0, 0]"
      >
        <TresPlaneGeometry :args="[2.4, 1]" />
        <TresMeshBasicMaterial color="#f2b33d" />
      </TresMesh>

      <!-- Cloison et porte à chaque bout -->
      <TresMesh :position="[cote * (LONGUEUR / 2 + 0.05), HAUTEUR / 2, 0]">
        <TresBoxGeometry :args="[0.1, HAUTEUR, LARGEUR]" />
        <TresMeshStandardMaterial color="#efe6d3" />
      </TresMesh>
      <TresMesh :position="[cote * (LONGUEUR / 2 - 0.03), 1.1, 0]">
        <TresBoxGeometry :args="[0.06, 2.2, 1.1]" />
        <TresMeshStandardMaterial color="#b8432a" />
      </TresMesh>
    </template>
  </ModeleOuForme>
</template>
