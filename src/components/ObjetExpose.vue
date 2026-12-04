<script setup>
import ModeleOuForme from './ModeleOuForme.vue'

const props = defineProps({
  objet: { type: Object, required: true }, // { id, nom, annee, modele, position }
})

// Piédestal : colonne grecque de 1 m avec son projecteur au plafond (design/piedestal/, copié dans public/).
// Le projecteur est du côté +z du modèle : on tourne le piédestal pour qu'il soit toujours côté allée.
const PIEDESTAL = `${import.meta.env.BASE_URL}piedestal.glb`
const versAllee = props.objet.position[2] > 0 ? Math.PI : 0

// Blender exporte le projecteur en candelas (des milliers) : beaucoup trop fort pour la scène
function reglerProjecteur(scene) {
  scene.traverse((o) => {
    if (!o.isSpotLight) return
    o.intensity = 10
    o.distance = 4
    o.penumbra = 0.35
  })
}

// Forme de secours : toujours la même pour un même objet (calculée depuis son id).
// Posée sur le dessus du piédestal (1 m), assez petite pour tenir sur son plateau (46 cm).
const FORMES = ['cube', 'cylindre', 'sphere', 'cone', 'octaedre', 'noeud']
const COULEURS = ['#b8432a', '#f2b33d', '#efe6d3']
const numero = [...String(props.objet.id)].reduce((total, lettre) => total + lettre.charCodeAt(0), 0)
const forme = FORMES[numero % FORMES.length]
const couleur = COULEURS[numero % COULEURS.length]
const HAUTEUR_FORME = { cube: 0.18, cylindre: 0.225, sphere: 0.2, cone: 0.25, octaedre: 0.26, noeud: 0.19 } // demi-hauteurs
</script>

<template>
  <!-- userData.cible : permet au viseur de reconnaître l'objet (portée en mètres) -->
  <TresGroup :position="objet.position" :user-data="{ cible: { type: 'objet', id: objet.id, portee: 10 } }">
    <ModeleOuForme :url="objet.modele">
      <TresGroup :rotation="[0, versAllee, 0]">
        <ModeleOuForme :url="PIEDESTAL" @charge="reglerProjecteur">
          <!-- Socle de secours, si piedestal.glb ne se charge pas -->
          <TresMesh :position="[0, 0.5, 0]">
            <TresCylinderGeometry :args="[0.2, 0.23, 1, 24]" />
            <TresMeshStandardMaterial color="#1e4a38" />
          </TresMesh>
        </ModeleOuForme>
      </TresGroup>
      <TresMesh :position="[0, 1 + HAUTEUR_FORME[forme], 0]">
        <TresBoxGeometry v-if="forme === 'cube'" :args="[0.36, 0.36, 0.36]" />
        <TresCylinderGeometry v-else-if="forme === 'cylindre'" :args="[0.17, 0.17, 0.45, 24]" />
        <TresSphereGeometry v-else-if="forme === 'sphere'" :args="[0.2, 24, 24]" />
        <TresConeGeometry v-else-if="forme === 'cone'" :args="[0.2, 0.5, 24]" />
        <TresOctahedronGeometry v-else-if="forme === 'octaedre'" :args="[0.26]" />
        <TresTorusKnotGeometry v-else :args="[0.13, 0.05, 96, 12]" />
        <TresMeshStandardMaterial :color="couleur" :roughness="0.5" />
      </TresMesh>
    </ModeleOuForme>
  </TresGroup>
</template>
