<script setup>
import ModeleOuForme from './ModeleOuForme.vue'

const props = defineProps({
  objet: { type: Object, required: true }, // { id, nom, annee, modele, position }
})

// Forme de secours : toujours la même pour un même objet (calculée depuis son id)
const FORMES = ['cube', 'cylindre', 'sphere', 'cone', 'octaedre', 'noeud']
const COULEURS = ['#b8432a', '#f2b33d', '#efe6d3']
const numero = [...String(props.objet.id)].reduce((total, lettre) => total + lettre.charCodeAt(0), 0)
const forme = FORMES[numero % FORMES.length]
const couleur = COULEURS[numero % COULEURS.length]
</script>

<template>
  <!-- userData.cible : permet au viseur de reconnaître l'objet (portée en mètres) -->
  <TresGroup :position="objet.position" :user-data="{ cible: { type: 'objet', id: objet.id, portee: 10 } }">
    <ModeleOuForme :url="objet.modele">
      <TresMesh :position="[0, 0.5, 0]">
        <TresCylinderGeometry :args="[0.35, 0.4, 1, 24]" />
        <TresMeshStandardMaterial color="#1e4a38" />
      </TresMesh>
      <TresMesh :position="[0, 1.4, 0]">
        <TresBoxGeometry v-if="forme === 'cube'" :args="[0.6, 0.6, 0.6]" />
        <TresCylinderGeometry v-else-if="forme === 'cylindre'" :args="[0.3, 0.3, 0.7, 24]" />
        <TresSphereGeometry v-else-if="forme === 'sphere'" :args="[0.35, 24, 24]" />
        <TresConeGeometry v-else-if="forme === 'cone'" :args="[0.35, 0.75, 24]" />
        <TresOctahedronGeometry v-else-if="forme === 'octaedre'" :args="[0.4]" />
        <TresTorusKnotGeometry v-else :args="[0.22, 0.08, 96, 12]" />
        <TresMeshStandardMaterial :color="couleur" :roughness="0.5" />
      </TresMesh>
    </ModeleOuForme>
  </TresGroup>
</template>
