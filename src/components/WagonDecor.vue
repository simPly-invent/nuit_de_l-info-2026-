<script setup>
import { MeshBasicMaterial } from 'three'
import ModeleOuForme from './ModeleOuForme.vue'

defineProps({
  url: { type: String, default: null },
})

// Mêmes dimensions que le modèle Blender attendu (voir SUPABASE.md)
const LONGUEUR = 20
const LARGEUR = 5
const HAUTEUR = 3
const FENETRES = [-7, -2.5, 2.5, 7]
const FENETRE_L = 2.4
const FENETRE_BAS = 1.3
const FENETRE_HAUT = 2.3

// Paroi de secours percée : les trumeaux entre les fenêtres, de x = -10 à 10
const bords = [-LONGUEUR / 2, ...FENETRES.flatMap((x) => [x - FENETRE_L / 2, x + FENETRE_L / 2]), LONGUEUR / 2]
const TRUMEAUX = []
for (let i = 0; i < bords.length; i += 2) TRUMEAUX.push({ x: (bords[i] + bords[i + 1]) / 2, l: bords[i + 1] - bords[i] })

// Les vitres du modèle Blender sont opaques : on les remplace par un voile transparent pour voir le paysage
// (DecorFenetres). MeshBasicMaterial : pas de reflets des lampes, qui voileraient le tunnel sombre.
const VITRE = new MeshBasicMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.08, depthWrite: false })
function vitresTransparentes(scene) {
  scene.traverse((o) => {
    if (o.isMesh && o.name.startsWith('Vitre_')) o.material = VITRE
  })
}
</script>

<template>
  <ModeleOuForme :url="url" @charge="vitresTransparentes">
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
      <!-- Paroi crème percée de fenêtres : bandeau bas, bandeau haut et trumeaux -->
      <TresMesh :position="[0, FENETRE_BAS / 2, cote * (LARGEUR / 2 + 0.05)]">
        <TresBoxGeometry :args="[LONGUEUR, FENETRE_BAS, 0.1]" />
        <TresMeshStandardMaterial color="#efe6d3" />
      </TresMesh>
      <TresMesh :position="[0, (FENETRE_HAUT + HAUTEUR) / 2, cote * (LARGEUR / 2 + 0.05)]">
        <TresBoxGeometry :args="[LONGUEUR, HAUTEUR - FENETRE_HAUT, 0.1]" />
        <TresMeshStandardMaterial color="#efe6d3" />
      </TresMesh>
      <TresMesh
        v-for="t in TRUMEAUX"
        :key="t.x"
        :position="[t.x, (FENETRE_BAS + FENETRE_HAUT) / 2, cote * (LARGEUR / 2 + 0.05)]"
      >
        <TresBoxGeometry :args="[t.l, FENETRE_HAUT - FENETRE_BAS, 0.1]" />
        <TresMeshStandardMaterial color="#efe6d3" />
      </TresMesh>
      <!-- Soubassement vert -->
      <TresMesh :position="[0, 0.45, cote * (LARGEUR / 2 - 0.02)]">
        <TresBoxGeometry :args="[LONGUEUR, 0.9, 0.06]" />
        <TresMeshStandardMaterial color="#1e4a38" />
      </TresMesh>
      <!-- Vitres : un voile bleuté, le paysage se voit au travers -->
      <TresMesh
        v-for="x in FENETRES"
        :key="x"
        :position="[x, (FENETRE_BAS + FENETRE_HAUT) / 2, cote * (LARGEUR / 2 + 0.05)]"
        :rotation="[0, cote === 1 ? Math.PI : 0, 0]"
      >
        <TresPlaneGeometry :args="[FENETRE_L, FENETRE_HAUT - FENETRE_BAS]" />
        <TresMeshBasicMaterial color="#cfe8f0" transparent :opacity="0.08" :depth-write="false" />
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
