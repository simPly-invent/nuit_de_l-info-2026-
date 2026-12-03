<script setup>
import { watch, onMounted, onUnmounted } from 'vue'
import { Euler, MathUtils, Raycaster, Vector2, Vector3 } from 'three'
import { useLoop, useTres } from '@tresjs/core'

// Dans <TresCanvas> : déplace la caméra et repère ce qui est visé (objet ou porte)
const props = defineProps({
  actif: { type: Boolean, default: false }, // visite en cours (souris capturée, ou écran tactile)
  tactile: { type: Boolean, default: false },
  directions: { type: Set, default: () => new Set() }, // flèches à l'écran enfoncées (mêmes codes que le clavier)
})
const emit = defineEmits(['cible', 'clic'])

const VITESSE = 3 // mètres par seconde
const LIMITE_X = 9.4 // l'intérieur du wagon (voir WagonDecor.vue)
const LIMITE_Z = 2.1

const { camera, scene, renderer } = useTres()

// event.code = position physique de la touche : ZQSD en AZERTY = KeyW KeyA KeyS KeyD
const touches = new Set()
const appuyer = (e) => touches.add(e.code)
const relacher = (e) => touches.delete(e.code)
const enfoncee = (...codes) => codes.some((code) => touches.has(code) || props.directions.has(code))

watch(
  () => props.actif,
  () => {
    touches.clear()
    changerCible(null)
  },
)

// --- Déplacement ---
const regard = new Vector3()

function deplacer(cam, delta) {
  const avant = enfoncee('KeyW', 'ArrowUp') - enfoncee('KeyS', 'ArrowDown')
  const cote = enfoncee('KeyD', 'ArrowRight') - enfoncee('KeyA', 'ArrowLeft')
  if (!avant && !cote) return

  cam.getWorldDirection(regard)
  regard.y = 0 // on marche à plat, même en regardant en l'air
  regard.normalize()
  // Avancer suit le regard ; aller à droite = perpendiculaire au regard (-z, x)
  const pas = new Vector3(regard.x * avant - regard.z * cote, 0, regard.z * avant + regard.x * cote)
  pas.normalize().multiplyScalar(VITESSE * delta)

  cam.position.x = MathUtils.clamp(cam.position.x + pas.x, -LIMITE_X, LIMITE_X)
  cam.position.z = MathUtils.clamp(cam.position.z + pas.z, -LIMITE_Z, LIMITE_Z)
}

// --- Visée : un rayon part d'un point de l'écran ---
const rayon = new Raycaster()
const point = new Vector2()
let cible = null

// x, y de -1 à 1 (0, 0 = centre de l'écran, là où est le viseur)
function cibleAuPoint(x, y) {
  rayon.setFromCamera(point.set(x, y), camera.value)
  const touche = rayon.intersectObjects(scene.value.children, true)[0]
  if (!touche) return null
  // On remonte les parents de ce qui est touché jusqu'à un élément marqué userData.cible
  for (let o = touche.object; o; o = o.parent) {
    const c = o.userData.cible
    if (c) return { type: c.type, id: c.id, proche: touche.distance <= c.portee }
  }
  return null
}

// On ne prévient la page que si la cible change (pas à chaque image)
function changerCible(nouvelle) {
  if (JSON.stringify(nouvelle) === JSON.stringify(cible)) return
  cible = nouvelle
  emit('cible', cible)
}

// Souris : le clic agit sur ce qui est au centre (sous le viseur)
function cliquer() {
  if (props.actif && !props.tactile && cible?.proche) emit('clic', cible)
}

// --- Écran tactile : glisser pour regarder, toucher un objet ou une porte pour l'ouvrir ---
const angles = new Euler(0, 0, 0, 'YXZ')
let doigt = null // { x, y, parcouru }

function poserDoigt(e) {
  doigt = { x: e.clientX, y: e.clientY, parcouru: 0 }
}

function glisserDoigt(e) {
  if (!doigt || !props.actif) return
  const dx = e.clientX - doigt.x
  const dy = e.clientY - doigt.y
  doigt = { x: e.clientX, y: e.clientY, parcouru: doigt.parcouru + Math.abs(dx) + Math.abs(dy) }

  angles.setFromQuaternion(camera.value.quaternion)
  angles.y -= dx * 0.005
  angles.x = MathUtils.clamp(angles.x - dy * 0.005, -1.4, 1.4) // pas de salto
  camera.value.quaternion.setFromEuler(angles)
}

function leverDoigt(e) {
  // Le doigt n'a presque pas bougé : c'est un toucher, pas un glissé
  if (doigt && doigt.parcouru < 10 && props.actif) {
    const zone = e.target.getBoundingClientRect()
    const x = ((e.clientX - zone.left) / zone.width) * 2 - 1
    const y = 1 - ((e.clientY - zone.top) / zone.height) * 2
    const c = cibleAuPoint(x, y)
    if (c?.proche) emit('clic', c)
  }
  doigt = null
}

// --- Branchement des événements ---
const canvas = renderer.domElement

onMounted(() => {
  window.addEventListener('keydown', appuyer)
  window.addEventListener('keyup', relacher)
  window.addEventListener('click', cliquer)
  if (props.tactile) {
    canvas.style.touchAction = 'none' // le navigateur ne fait ni défiler ni zoomer la page
    canvas.addEventListener('pointerdown', poserDoigt)
    canvas.addEventListener('pointermove', glisserDoigt)
    canvas.addEventListener('pointerup', leverDoigt)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', appuyer)
  window.removeEventListener('keyup', relacher)
  window.removeEventListener('click', cliquer)
  canvas.removeEventListener('pointerdown', poserDoigt)
  canvas.removeEventListener('pointermove', glisserDoigt)
  canvas.removeEventListener('pointerup', leverDoigt)
})

const { onBeforeRender } = useLoop()
onBeforeRender(({ delta }) => {
  if (!props.actif || !camera.value) return
  deplacer(camera.value, delta)
  changerCible(cibleAuPoint(0, 0))
})
</script>

<template>
  <!-- Rien à afficher : ce composant ne fait que du comportement -->
</template>
