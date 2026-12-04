<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getWagon, getWagons, getObjet } from '../api.js'
import { prechargerWagon } from '../modeles.js'
import BarreWagon from '../components/BarreWagon.vue'
import SceneWagon from '../components/SceneWagon.vue'
import ListeObjets from '../components/ListeObjets.vue'
import BilletExposition from '../components/BilletExposition.vue'
import CroixDirection from '../components/CroixDirection.vue'
import HudConducteur from '../components/HudConducteur.vue'

const route = useRoute()
const router = useRouter()

const wagon = ref(null)
const wagons = ref([])
const erreur = ref('')

// Écran tactile : pas de capture de souris, on visite au doigt et avec les flèches à l'écran
const tactile = window.matchMedia('(pointer: coarse)').matches
const directions = reactive(new Set()) // flèches à l'écran enfoncées

const verrouille = ref(false) // souris capturée par la scène ?
const cible = ref(null) // ce qui est sous le viseur : { type, id, proche }
const listeOuverte = ref(false)
const objetOuvert = ref(null) // id de l'objet dont le billet est affiché
const modeMascotte = ref(localStorage.getItem('mode-mascotte') || 'bavard')
const messageMascotte = ref('Bienvenue à bord ! Regardez autour de vous, il y a des trésors dans ce wagon.')
const objetsDecouverts = reactive(new Set())
let timerSurvol = null
let timerInactivite = null
let timerBavard = null
let dernierObjetAnnonce = null

// Sans WebGL (3D bloquée par le navigateur, vieille carte graphique) : pas de scène,
// on propose la liste des objets à la place
const avec3D = webglDisponible()

function webglDisponible() {
  const canvas = document.createElement('canvas')
  const contexte = canvas.getContext('webgl2') || canvas.getContext('webgl')
  contexte?.getExtension('WEBGL_lose_context')?.loseContext() // libère ce contexte de test
  return Boolean(contexte)
}

// On peut se déplacer et viser seulement si aucune fenêtre (liste, billet) n'est ouverte
const actif = computed(
  () => avec3D && (verrouille.value || tactile) && !listeOuverte.value && objetOuvert.value === null,
)

function message(text) { messageMascotte.value = text }
function definirMode(mode) {
  modeMascotte.value = mode
  localStorage.setItem('mode-mascotte', mode)
  if (mode !== 'bavard') messageMascotte.value = ''
}
function resetInactivite() {
  clearTimeout(timerInactivite)
  if (modeMascotte.value !== 'bavard') return
  timerInactivite = setTimeout(() => {
    const fun = [
      'Le train avance à la vitesse de la curiosité ! Et vous avez un sacré bon rythme.',
      'Petit conseil du chef : les plus belles histoires se cachent parfois dans les petits détails.',
      'Pas de retard annoncé… sauf pour ceux qui restent bouche bée devant les inventions !',
      'Contrôle des billets : votre curiosité est parfaitement en règle.',
      'À bord, on a le droit de s’émerveiller sans réservation.',
      'Je connais cette ligne par cœur, mais chaque voyage me réserve une surprise.',
      'Prochain arrêt : une anecdote qui pourrait bien vous étonner.',
    ]
    message(fun[Math.floor(Math.random() * fun.length)])
  }, 5000)
}
function entreeClavier(e) {
  if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace') messageMascotte.value = ''
  resetInactivite()
}
watch(cible, (c) => {
  clearTimeout(timerSurvol)
  if (c?.type !== 'objet' || modeMascotte.value === 'silencieux') return
  timerSurvol = setTimeout(async () => {
    const objet = wagon.value?.objets.find((o) => o.id === c.id)
    if (!objet || cible.value?.type !== 'objet' || cible.value.id !== c.id) return
    objetsDecouverts.add(objet.id)
    if (modeMascotte.value === 'bavard' || dernierObjetAnnonce !== objet.id) {
      try {
        const fiche = await getObjet(objet.id)
        if (cible.value?.type !== 'objet' || cible.value.id !== c.id) return
        const resume = fiche.description?.trim() || 'Une découverte fascinante de cette époque.'
        const court = resume.length > 230 ? `${resume.slice(0, 227).trimEnd()}…` : resume
        message(`${fiche.nom} · ${fiche.annee}\n${court}`)
      } catch {
        message(`${objet.nom} · ${objet.annee}\nUne belle étape de notre histoire !`)
      }
      dernierObjetAnnonce = objet.id
    }
    resetInactivite()
  }, 1000)
})

onMounted(async () => {
  try {
    const [w, liste] = await Promise.all([getWagon(route.params.id), getWagons()])
    wagon.value = w
    wagons.value = liste
    document.title = `Wagon ${w.debut}-${w.fin} · Musée-Train 2046`
  } catch (e) {
    console.error(e)
    erreur.value = "Impossible d'ouvrir ce wagon : le serveur ne répond pas ou le wagon n'existe pas."
    return
  }
  if (modeMascotte.value !== 'bavard') messageMascotte.value = ''
  prechargerSuivant()
  resetInactivite()
  window.addEventListener('keydown', entreeClavier)
  window.addEventListener('pointermove', resetInactivite)
  timerBavard = setInterval(() => {
    if (modeMascotte.value === 'bavard' && actif.value) message('Alors, quelle découverte vous a le plus surpris ?')
  }, 45000)
})
onUnmounted(() => {
  window.removeEventListener('keydown', entreeClavier)
  window.removeEventListener('pointermove', resetInactivite)
  clearTimeout(timerSurvol); clearTimeout(timerInactivite); clearInterval(timerBavard)
  if (avec3D) prechargerSuivant() // sans 3D, inutile de télécharger les modèles
})

// Pendant la visite, on prépare le wagon suivant : en passant la porte, il s'ouvre sans attente
async function prechargerSuivant() {
  await prechargerWagon(wagon.value) // d'abord finir le wagon actuel, pour ne pas le ralentir
  if (!suivant.value) return
  try {
    await prechargerWagon(await getWagon(suivant.value.id))
  } catch {
    // Pas grave : il se chargera normalement en passant la porte
  }
}

const place = computed(() => wagons.value.findIndex((w) => String(w.id) === String(route.params.id)))
const precedent = computed(() => wagons.value[place.value - 1] || null)
const suivant = computed(() => (place.value >= 0 ? wagons.value[place.value + 1] || null : null))

// Texte sous le viseur
const etiquette = computed(() => {
  const c = cible.value
  if (!c) return ''
  if (!c.proche) return 'Approchez-vous'
  if (c.type === 'objet') return wagon.value.objets.find((o) => o.id === c.id)?.nom
  const voisin = c.id === 'suivant' ? suivant.value : precedent.value
  return voisin ? `Wagon ${voisin.debut} – ${voisin.fin}` : 'Descendre en gare'
})

function ouvrirBillet(id) {
  document.exitPointerLock() // libère la souris pour lire le billet
  listeOuverte.value = false
  objetOuvert.value = id
}

function ouvrirListe() {
  document.exitPointerLock()
  listeOuverte.value = true
}

// Clic avec le viseur sur un objet ou une porte (proche)
function cliquer(c) {
  if (c.type === 'objet') return ouvrirBillet(c.id)
  if (c.id === 'suivant' && objetsDecouverts.size === 0 && modeMascotte.value !== 'silencieux') {
    message('Avant de repartir, découvrons au moins un objet de ce wagon !')
    return
  }
  const voisin = c.id === 'suivant' ? suivant.value : precedent.value
  router.push(voisin ? `/wagon/${voisin.id}` : '/')
}
</script>

<template>
  <div class="fixed inset-0 overflow-hidden bg-noir text-creme">
    <p v-if="erreur" role="alert" class="m-auto mt-24 max-w-md border-2 border-rouge bg-creme p-5 text-noir">
      {{ erreur }}
      <RouterLink to="/" class="mt-3 block font-mono uppercase underline">Retourner en gare</RouterLink>
    </p>
    <p v-else-if="!wagon" role="status" class="mt-24 text-center font-mono text-ambre uppercase">
      Le train entre en gare…
    </p>

    <template v-else>
      <div class="absolute inset-0">
        <SceneWagon
          v-if="avec3D"
          :wagon="wagon"
          :actif="actif"
          :tactile="tactile"
          :directions="directions"
          @verrou="verrouille = $event"
          @cible="cible = $event"
          @clic="cliquer"
        />
        <div v-else class="grid h-full place-items-center p-5">
          <div class="max-w-md border-2 border-ambre bg-tableau p-5 text-center font-mono text-sm text-ambre">
            <p>La 3D n'est pas disponible sur cet ordinateur. Les objets du wagon restent accessibles :</p>
            <button
              type="button"
              class="mt-4 border border-ambre px-3 py-1 uppercase hover:bg-ambre hover:text-tableau"
              @click="ouvrirListe"
            >
              Voir les objets du wagon
            </button>
          </div>
        </div>
      </div>

      <BarreWagon :wagon="wagon" :numero="place + 1" :total="wagons.length" @liste="ouvrirListe" />
      <HudConducteur :message="messageMascotte" :mode="modeMascotte" :conducteur="wagon.conducteur" @mode="definirMode" />

      <!-- Viseur (décoratif : au clavier, on passe par la liste des objets) -->
      <div v-if="actif" aria-hidden="true" class="pointer-events-none absolute inset-0 grid place-items-center">
        <div class="relative">
          <div class="size-3 rounded-full border-2 border-noir" :class="cible?.proche ? 'bg-ambre' : 'bg-creme'"></div>
          <p
            v-if="etiquette"
            class="absolute top-full left-1/2 mt-3 -translate-x-1/2 bg-noir px-2 py-1 font-mono text-xs whitespace-nowrap text-ambre uppercase"
          >
            {{ etiquette }}
          </p>
        </div>
      </div>

      <!-- Invitation à entrer, quand la souris est libre (les clics traversent jusqu'à la scène) -->
      <p
        v-else-if="avec3D && !listeOuverte && objetOuvert === null"
        class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-ambre bg-tableau px-5 py-3 text-center font-mono text-sm text-ambre uppercase"
      >
        Cliquez pour entrer dans le wagon
      </p>

      <p v-if="avec3D" class="absolute right-3 bottom-3 max-w-[60%] bg-noir px-2 py-1 font-mono text-[11px] text-creme uppercase">
        <template v-if="tactile">Glisser : regarder · Flèches : avancer · Toucher un objet : l'ouvrir</template>
        <template v-else>ZQSD / flèches : avancer · Souris : regarder · Clic : ouvrir · Échap : libérer la souris</template>
      </p>

      <CroixDirection
        v-if="tactile && actif"
        class="absolute bottom-3 left-3"
        @appui="directions.add($event)"
        @relache="directions.delete($event)"
      />

      <ListeObjets
        v-if="listeOuverte"
        :objets="wagon.objets"
        :precedent="precedent"
        :suivant="suivant"
        @choisir="ouvrirBillet"
        @fermer="listeOuverte = false"
      />
      <BilletExposition v-if="objetOuvert !== null" :objet-id="objetOuvert" @fermer="objetOuvert = null" />
    </template>
  </div>
</template>
