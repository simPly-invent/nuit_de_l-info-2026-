<script setup>
import { shallowRef, watch } from 'vue'
import { Group } from 'three'
import { useLoop } from '@tresjs/core'
import { chargerModele } from '../modeles.js'

// Le conducteur en 3D (dans le petit canvas du portrait) : il respire, cligne des yeux,
// bouge la tête et la moustache quand il parle, et fait coucou à chaque nouvelle phrase.
// En mode Silencieux, il fait la sieste.
const props = defineProps({
  url: { type: String, default: null },
  parole: { type: Number, default: 0 }, // augmente à chaque nouvelle phrase : il parle et réagit
  duree: { type: Number, default: 2 }, // en secondes, le temps qu'il parle
  endormi: { type: Boolean, default: false }, // mode Silencieux : il fait la sieste
})
const emit = defineEmits(['absent']) // modèle introuvable : le portrait affiche autre chose

// prefers-reduced-motion : le conducteur reste immobile
const immobile = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const modele = shallowRef(null)
let tete = null
let bras = null
let moustaches = []
let yeux = []

if (props.url) chargerModele(props.url).then(preparer).catch(() => emit('absent'))
else emit('absent')

// Dans le modèle, chaque morceau est à part : on regroupe ceux de la tête (pivot au cou)
// et du bras droit (pivot à l'épaule) pour les faire bouger d'un bloc
function preparer(scene) {
  const corps = scene.getObjectByName('TrainDriver') || scene
  tete = new Group()
  tete.position.set(0, 1.45, 0)
  bras = new Group()
  bras.position.set(-0.3, 1.27, 0) // son bras droit est du côté -x (il regarde vers +z)
  corps.add(tete, bras)
  scene.updateMatrixWorld(true)

  for (const morceau of [...corps.children]) {
    if (/^(Head|Eye|Cheek|Ear|Nose|Moustache|Cap)/.test(morceau.name)) tete.attach(morceau)
    else if (/^(Arm|GloveCuff|Hand)_-1$/.test(morceau.name)) bras.attach(morceau)
  }
  moustaches = tete.children.filter((m) => m.name.startsWith('Moustache'))
  yeux = tete.children.filter((m) => m.name.startsWith('Eye'))
  // On garde les valeurs d'origine : les animations partent de là (le modèle a ses propres échelles)
  for (const m of moustaches) m.userData.hauteur = m.position.y
  for (const oeil of yeux) oeil.userData.echelle = oeil.scale.y
  modele.value = scene
}

let debutParole = -10
let prochainClin = 2
watch(
  () => props.parole,
  () => (debutParole = performance.now() / 1000),
)

const { onBeforeRender } = useLoop()
onBeforeRender(() => {
  if (!modele.value) return
  const fermer = (ferme) => yeux.forEach((oeil) => (oeil.scale.y = oeil.userData.echelle * (ferme ? 0.1 : 1)))
  const t = performance.now() / 1000

  // Sieste (mode Silencieux) : yeux fermés, la tête qui pique du nez, il ne parle pas
  if (props.endormi) {
    fermer(true)
    if (immobile) return
    modele.value.position.y = 0
    bras.rotation.z = 0
    modele.value.scale.y = 1 + Math.sin(t * 0.9) * 0.01
    tete.rotation.set(0.22 + Math.sin(t * 0.9) * 0.04, 0, 0)
    for (const m of moustaches) m.position.y = m.userData.hauteur
    return
  }
  if (immobile) return fermer(false)

  const depuis = t - debutParole
  const parle = depuis < props.duree

  modele.value.scale.y = 1 + Math.sin(t * 1.6) * 0.006 // respiration

  // Tête : se balance doucement, hoche quand il parle ; moustache qui saute en rythme
  tete.rotation.z = Math.sin(t * 0.9) * 0.035
  tete.rotation.x = parle ? Math.sin(t * 9) * 0.05 : 0
  for (const m of moustaches) m.position.y = m.userData.hauteur + (parle ? Math.abs(Math.sin(t * 16)) * 0.02 : 0)

  // Réaction à une nouvelle phrase (1,2 s) : petit saut et coucou de la main
  if (depuis < 1.2) {
    const r = depuis / 1.2
    modele.value.position.y = Math.sin(Math.min(depuis / 0.3, 1) * Math.PI) * 0.05
    bras.rotation.z = -Math.sin(r * Math.PI) * (2.2 + Math.sin(depuis * 22) * 0.25)
  } else {
    modele.value.position.y = 0
    bras.rotation.z = 0
  }

  // Clin d'œil toutes les 3 à 5 secondes
  if (t > prochainClin + 0.12) prochainClin = t + 3 + Math.random() * 2
  fermer(t > prochainClin)
})
</script>

<template>
  <!-- Tourné un peu de trois quarts -->
  <primitive v-if="modele" :object="modele" :rotation="[0, -0.35, 0]" />
</template>
