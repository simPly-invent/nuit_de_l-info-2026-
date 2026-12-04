<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getWagon, getWagons, getObjet, getUtilisateur } from '../api.js'
import { prechargerWagon } from '../modeles.js'
import BarreWagon from '../components/BarreWagon.vue'
import SceneWagon from '../components/SceneWagon.vue'
import ListeObjets from '../components/ListeObjets.vue'
import BilletExposition from '../components/BilletExposition.vue'
import CroixDirection from '../components/CroixDirection.vue'
import HudConducteur from '../components/HudConducteur.vue'
import { t, langue, sombre, estSousMarin } from '../voyage.js'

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

// Le chef de bord appelle le visiteur par son pseudo s'il s'est connecté (page /connexion).
// Demandé une seule fois à l'API ; sans API ou sans connexion, il parle sans prénom.
const prenom = ref('')
const utilisateur = getUtilisateur().catch(() => null)
const avecPrenom = (debut) => (prenom.value ? `${debut}, ${prenom.value}` : debut) // « Bienvenue à bord, Wassim »

function bienvenue() {
  return t(
    `${avecPrenom('Bienvenue à bord')} ! Regardez autour de vous, il y a des trésors dans ce wagon.`,
    `${avecPrenom('Welcome aboard')}! Look around, there are treasures in this wagon.`,
  )
}
const messageMascotte = ref(bienvenue())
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
      t('Le train avance à la vitesse de la curiosité ! Et vous avez un sacré bon rythme.', 'This train runs at the speed of curiosity! And you are keeping a great pace.'),
      t('Petit conseil du chef : les plus belles histoires se cachent parfois dans les petits détails.', 'A tip from the manager: the best stories often hide in the smallest details.'),
      t('Pas de retard annoncé… sauf pour ceux qui restent bouche bée devant les inventions !', 'No delays announced… except for those left speechless by the inventions!'),
      t('Contrôle des billets : votre curiosité est parfaitement en règle.', 'Ticket inspection: your curiosity is perfectly in order.'),
      t('À bord, on a le droit de s’émerveiller sans réservation.', 'On board, you may marvel without a reservation.'),
      t('Je connais cette ligne par cœur, mais chaque voyage me réserve une surprise.', 'I know this line by heart, but every journey still surprises me.'),
      t('Prochain arrêt : une anecdote qui pourrait bien vous étonner.', 'Next stop: an anecdote that might just surprise you.'),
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
        const resume = fiche.description?.trim() || t('Une découverte fascinante de cette époque.', 'A fascinating discovery from this era.')
        const court = resume.length > 230 ? `${resume.slice(0, 227).trimEnd()}…` : resume
        message(`${fiche.nom} · ${fiche.annee}\n${court}`)
      } catch {
        message(`${objet.nom} · ${objet.annee}\n${t('Une belle étape de notre histoire !', 'A fine milestone in our history!')}`)
      }
      dernierObjetAnnonce = objet.id
    }
    resetInactivite()
  }, 1000)
})

// La page reste en place d'un wagon à l'autre (voir App.vue) : on charge le wagon de l'adresse,
// et on recommence à chaque changement d'adresse (porte, liste des objets, bouton retour du navigateur)
const entree = ref('debut') // 'debut' : on arrive · 'arriere' / 'fond' : on vient de traverser cette porte en marchant

async function ouvrirWagon(id) {
  try {
    // Déjà en mémoire si préchargé : immédiat (l'utilisateur n'est demandé qu'une fois, au premier wagon)
    const [w, liste, connecte] = await Promise.all([getWagon(id), getWagons(), utilisateur])
    if (String(route.params.id) !== String(id)) return // on est déjà passé à un autre wagon
    erreur.value = ''
    entree.value = ['arriere', 'fond'].includes(history.state?.entree) ? history.state.entree : 'debut'
    prenom.value = connecte?.profile?.username || ''
    // Tout ce qui dépendait de l'ancien wagon repart de zéro
    cible.value = null
    listeOuverte.value = false
    objetOuvert.value = null
    objetsDecouverts.clear()
    dernierObjetAnnonce = null
    clearTimeout(timerSurvol)
    messageMascotte.value = modeMascotte.value === 'bavard' ? bienvenue() : ''
    wagons.value = liste
    wagon.value = w
    document.title = `Wagon ${w.debut}-${w.fin} · Musée-Train 2046`
  } catch (e) {
    console.error(e)
    erreur.value = t(
      "Impossible d'ouvrir ce wagon : le serveur ne répond pas ou le wagon n'existe pas.",
      'Could not open this wagon: the server is not responding or the wagon does not exist.',
    )
    return
  }
  if (avec3D) prechargerVoisins() // sans 3D, inutile de télécharger les modèles
  resetInactivite()
}

watch(
  () => route.params.id,
  (id) => id && ouvrirWagon(id),
)

onMounted(() => {
  ouvrirWagon(route.params.id)
  window.addEventListener('keydown', entreeClavier)
  window.addEventListener('pointermove', resetInactivite)
  timerBavard = setInterval(() => {
    if (modeMascotte.value === 'bavard' && actif.value) message(t(`${avecPrenom('Alors')}, quelle découverte vous a le plus surpris ?`, `${avecPrenom('So')}, which discovery surprised you the most?`))
  }, 45000)
})
onUnmounted(() => {
  sombre.value = false // on quitte le wagon : plus de tunnel
  window.removeEventListener('keydown', entreeClavier)
  window.removeEventListener('pointermove', resetInactivite)
  clearTimeout(timerSurvol); clearTimeout(timerInactivite); clearInterval(timerBavard)
})

// --- Le tunnel ---
// Entrée : thème sombre (les lumières du wagon baissent d'elles-mêmes, voir EclairageWagon.vue). Sortie : thème clair.
function passerTunnel(dedans) {
  sombre.value = dedans
  // Sous la mer, l'écran tremble légèrement tant qu'on est dans le tunnel (voir .vibration dans style.css)
  vibre.value = dedans && estSousMarin(wagon.value)
  if (vibre.value) turbulences()
}

// Entrée dans le tunnel sous la mer : le chef de bord prévient
const vibre = ref(false)
function turbulences() {
  if (modeMascotte.value === 'silencieux') return
  message(
    t(
      'Attention, nous plongeons sous la mer : il y a des turbulences ! Accrochez-vous bien.',
      'Attention, we are diving under the sea: there is some turbulence! Hold on tight.',
    ),
  )
  resetInactivite()
}

// À mi-tunnel, on passe la frontière : le site change de langue et le chef de bord l'annonce
function passerFrontiere() {
  langue.value = langue.value === 'fr' ? 'en' : 'fr'
  if (modeMascotte.value === 'silencieux') return
  message(
    t(
      `${avecPrenom('Bienvenue en France')} ! Nous venons de passer la frontière : le musée vous parle de nouveau en français.`,
      `${avecPrenom('Welcome to the United Kingdom')}! We have just crossed the border: the museum now speaks English.`,
    ),
  )
  resetInactivite()
}

// Pendant la visite, on prépare les deux wagons voisins (données et décor 3D déjà décodé) :
// en passant une porte, le wagon s'ouvre sans attente
async function prechargerVoisins() {
  await prechargerWagon(wagon.value) // d'abord finir le wagon actuel, pour ne pas le ralentir
  for (const voisin of [suivant.value, precedent.value]) {
    if (!voisin) continue
    try {
      await prechargerWagon(await getWagon(voisin.id), { preparerDecor: true })
    } catch {
      // Pas grave : il se chargera en passant la porte
    }
  }
}

const place = computed(() => wagons.value.findIndex((w) => String(w.id) === String(route.params.id)))
const precedent = computed(() => wagons.value[place.value - 1] || null)
const suivant = computed(() => (place.value >= 0 ? wagons.value[place.value + 1] || null : null))

// Texte sous le viseur
const etiquette = computed(() => {
  const c = cible.value
  if (!c) return ''
  if (!c.proche) return t('Approchez-vous', 'Come closer')
  if (c.type === 'objet') return wagon.value.objets.find((o) => o.id === c.id)?.nom
  const voisin = c.id === 'suivant' ? suivant.value : precedent.value
  return voisin ? `Wagon ${voisin.debut} – ${voisin.fin}` : t('Descendre en gare', 'Get off at the station')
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
  passerPorte(c.id)
}

// Porte touchée en marchant (ou cliquée) : on passe directement dans le wagon voisin
function passerPorte(id, enMarchant = false) {
  if (id === 'suivant' && objetsDecouverts.size === 0 && modeMascotte.value !== 'silencieux') {
    message(t(`${avecPrenom('Avant de repartir')}, découvrons au moins un objet de ce wagon !`, `${avecPrenom('Before moving on')}, let's discover at least one object in this wagon!`))
    return
  }
  const voisin = id === 'suivant' ? suivant.value : precedent.value
  // Au bout du train, on descend en gare seulement avec un clic : pas en reculant d'un pas par mégarde
  if (!voisin) return enMarchant ? undefined : router.push('/')
  // Par la porte du fond, on ressort par la porte arrière du wagon suivant ; par la porte arrière, au fond du précédent
  router.push({ path: `/wagon/${voisin.id}`, state: { entree: id === 'suivant' ? 'arriere' : 'fond' } })
}
</script>

<template>
  <div class="fixed inset-0 overflow-hidden bg-fond text-encre">
    <p v-if="erreur" role="alert" class="m-auto mt-24 max-w-md border-2 border-rouge bg-papier p-5 text-encre">
      {{ erreur }}
      <RouterLink to="/" class="mt-3 block font-mono uppercase underline">{{ t('Retourner en gare', 'Back to the station') }}</RouterLink>
    </p>
    <p v-else-if="!wagon" role="status" class="mt-24 text-center font-mono text-accent uppercase">
      {{ t('Le train entre en gare…', 'The train is pulling in…') }}
    </p>

    <template v-else>
      <div class="absolute inset-0" :class="{ vibration: vibre }">
        <SceneWagon
          v-if="avec3D"
          :wagon="wagon"
          :actif="actif"
          :tactile="tactile"
          :directions="directions"
          :entree="entree"
          @verrou="verrouille = $event"
          @cible="cible = $event"
          @clic="cliquer"
          @porte="(id) => passerPorte(id, true)"
          @tunnel="passerTunnel"
          @frontiere="passerFrontiere"
        />
        <div v-else class="grid h-full place-items-center p-5">
          <div class="max-w-md border-2 border-accent bg-papier p-5 text-center font-mono text-sm text-accent">
            <p>
              {{
                t(
                  "La 3D n'est pas disponible sur cet ordinateur. Les objets du wagon restent accessibles :",
                  '3D is not available on this computer. The objects in this wagon are still available:',
                )
              }}
            </p>
            <button
              type="button"
              class="mt-4 border border-accent px-3 py-1 uppercase hover:bg-accent hover:text-papier"
              @click="ouvrirListe"
            >
              {{ t('Voir les objets du wagon', 'See the objects in this wagon') }}
            </button>
          </div>
        </div>
      </div>

      <BarreWagon :wagon="wagon" :numero="place + 1" :total="wagons.length" @liste="ouvrirListe" />
      <HudConducteur :message="messageMascotte" :mode="modeMascotte" :conducteur="wagon.conducteur" :avec3d="avec3D" @mode="definirMode" />

      <!-- Viseur (décoratif : au clavier, on passe par la liste des objets) -->
      <div v-if="actif" aria-hidden="true" class="pointer-events-none absolute inset-0 grid place-items-center">
        <div class="relative">
          <div class="size-3 rounded-full border-2 border-noir" :class="cible?.proche ? 'bg-ambre' : 'bg-creme'"></div>
          <p
            v-if="etiquette"
            class="absolute top-full left-1/2 mt-3 -translate-x-1/2 bg-papier px-2 py-1 font-mono text-xs whitespace-nowrap text-accent uppercase"
          >
            {{ etiquette }}
          </p>
        </div>
      </div>

      <!-- Invitation à entrer, quand la souris est libre (les clics traversent jusqu'à la scène) -->
      <p
        v-else-if="avec3D && !listeOuverte && objetOuvert === null"
        class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-accent bg-papier px-5 py-3 text-center font-mono text-sm text-accent uppercase"
      >
        {{ t('Cliquez pour entrer dans le wagon', 'Click to enter the wagon') }}
      </p>

      <p v-if="avec3D" class="absolute right-3 bottom-3 max-w-[60%] bg-papier px-2 py-1 font-mono text-[11px] text-encre uppercase">
        <template v-if="tactile">
          {{ t("Glisser : regarder · Flèches : avancer · Toucher un objet : l'ouvrir", 'Swipe: look · Arrows: move · Tap an object: open it') }}
        </template>
        <template v-else>
          {{
            t(
              'ZQSD / flèches : avancer · Souris : regarder · Clic : ouvrir · Échap : libérer la souris',
              'WASD / arrows: move · Mouse: look · Click: open · Esc: release the mouse',
            )
          }}
        </template>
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
