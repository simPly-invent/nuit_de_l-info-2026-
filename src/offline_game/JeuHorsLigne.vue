<script setup>
// Le jeu hors ligne, par-dessus tout le site. Il s'ouvre tout seul quand le réseau lâche (voir connexion.js).
// Clavier : flèches / ZQSD / WASD, P = pause, M = son, Échap = fermer. Écran tactile : glisser le doigt.
import { ref, reactive, watch, onBeforeUnmount, nextTick } from 'vue'
import { reseau, fermerJeu } from './connexion.js'
import { creerJeu } from './moteur.js'
import { basculerMuet, estMuet, activer as activerSon, suspendre as suspendreSon } from './sons.js'
import { BUGS } from './sprites.js'
import { t } from '../voyage.js'

const zone = ref(null)
const canvas = ref(null)
const fenetre = ref(null)
const hud = reactive({ score: 0, record: 0, vies: 3, niveau: 1, phase: 'attente', pause: false })
const muet = ref(estMuet())
let jeu = null

const TOUCHES = {
  ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite',
  z: 'haut', s: 'bas', q: 'gauche', d: 'droite', w: 'haut', a: 'gauche',
}

function ouvrir() {
  nextTick(() => {
    jeu = creerJeu(canvas.value, { surHud: (h) => Object.assign(hud, h) })
    if (import.meta.env.DEV) window.jeuHorsLigne = jeu // en dev : inspecter la partie depuis la console
    fenetre.value?.focus()
  })
  // Capture : le jeu passe avant les commandes du wagon (ZQSD, clic pour capturer la souris)
  window.addEventListener('keydown', clavier, true)
  window.addEventListener('keyup', bloquer, true)
}

function fermer() {
  jeu?.detruire()
  jeu = null
  suspendreSon()
  window.removeEventListener('keydown', clavier, true)
  window.removeEventListener('keyup', bloquer, true)
  fermerJeu()
}

watch(() => reseau.jeuOuvert, (ouvert) => (ouvert ? ouvrir() : fermer()), { immediate: true })
onBeforeUnmount(() => reseau.jeuOuvert && fermer())

function bloquer(e) {
  e.stopImmediatePropagation()
}

function clavier(e) {
  if (!jeu) return
  // Tab reste libre (navigation au clavier vers les boutons)
  if (e.key === 'Tab') return
  e.stopImmediatePropagation()
  const touche = e.key.length === 1 ? e.key.toLowerCase() : e.key
  if (touche === 'Escape') return fermer()
  if (e.target instanceof HTMLButtonElement && (touche === 'Enter' || touche === ' ')) return // le bouton fait son travail
  e.preventDefault()
  activerSon()
  if (TOUCHES[touche]) jeu.direction(TOUCHES[touche])
  else if (touche === 'p') jeu.basculerPause()
  else if (touche === 'm') muet.value = basculerMuet()
  else if (touche === 'Enter' || touche === ' ') jeu.action()
}

// --- Tactile : on glisse le doigt dans la direction voulue ---
let doigt = null
function poser(e) {
  activerSon()
  doigt = { x: e.clientX, y: e.clientY }
  if (hud.phase === 'attente' || hud.phase === 'fin' || hud.pause) jeu?.action()
}
function glisser(e) {
  if (!doigt) return
  const dx = e.clientX - doigt.x
  const dy = e.clientY - doigt.y
  if (Math.hypot(dx, dy) < 18) return
  jeu?.direction(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy > 0 ? 'bas' : 'haut')
  doigt = { x: e.clientX, y: e.clientY } // on peut enchaîner les virages sans lever le doigt
}
function lever() {
  doigt = null
}

function son() {
  activerSon()
  muet.value = basculerMuet()
}

const score = (n) => String(n).padStart(6, '0')
</script>

<template>
  <Transition name="jeu">
    <div
      v-if="reseau.jeuOuvert"
      ref="fenetre"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titre-jeu"
      tabindex="-1"
      class="jeu-hors-ligne fixed inset-0 z-50 flex flex-col bg-[#0d110f] font-mono text-creme outline-none"
      @click.stop
      @pointerdown.stop
    >
      <!-- Tableau des départs façon gare : état du réseau, score, record -->
      <header class="flex flex-wrap items-center gap-x-5 gap-y-1 border-b-2 border-rouge bg-tableau px-4 py-2 text-xs sm:text-sm">
        <h2 id="titre-jeu" class="font-titre text-xl tracking-wide text-ambre uppercase sm:text-2xl">
          {{ t('Hors ligne express', 'Offline express') }}
        </h2>
        <p class="flex items-center gap-2 text-ambre uppercase" role="status">
          <span class="voyant" :class="reseau.enLigne ? 'bg-[#3f9a6f]' : 'bg-rouge'" aria-hidden="true" />
          {{ reseau.enLigne ? t('Réseau revenu', 'Back online') : reseau.cause || t('Hors ligne', 'Offline') }}
        </p>
        <dl class="ml-auto flex gap-5 tabular-nums">
          <div><dt class="text-[10px] text-creme/60 uppercase">Score</dt><dd class="text-base text-creme">{{ score(hud.score) }}</dd></div>
          <div><dt class="text-[10px] text-creme/60 uppercase">Record</dt><dd class="text-base text-ambre">{{ score(hud.record) }}</dd></div>
          <div><dt class="text-[10px] text-creme/60 uppercase">{{ t('Voie', 'Track') }}</dt><dd class="text-base">{{ hud.niveau }}</dd></div>
          <div>
            <dt class="text-[10px] text-creme/60 uppercase">{{ t('Locos', 'Lives') }}</dt>
            <dd class="text-base text-rouge" :aria-label="String(hud.vies)">{{ '▮'.repeat(Math.max(0, hud.vies)) || '–' }}</dd>
          </div>
        </dl>
        <div class="flex gap-2">
          <button type="button" class="bouton" :aria-pressed="muet" @click="son">{{ muet ? t('Son coupé', 'Muted') : t('Son', 'Sound') }}</button>
          <button type="button" class="bouton" @click="fermer">{{ t('Fermer', 'Close') }}</button>
        </div>
      </header>

      <!-- Bandeau quand le réseau revient : la partie continue, on choisit -->
      <Transition name="bandeau">
        <div v-if="reseau.enLigne" class="flex flex-wrap items-center justify-center gap-3 bg-vert px-4 py-2 text-sm">
          <span>{{ t('La connexion est revenue. Le musée vous attend.', 'You are back online. The museum awaits.') }}</span>
          <button type="button" class="bouton bg-ambre text-noir" @click="fermer">{{ t('Reprendre la visite', 'Back to the museum') }}</button>
        </div>
      </Transition>

      <div
        ref="zone"
        class="ecran relative flex min-h-0 flex-1 items-center justify-center p-2"
        @pointerdown="poser"
        @pointermove="glisser"
        @pointerup="lever"
        @pointercancel="lever"
      >
        <canvas ref="canvas" class="block" :aria-label="t('Le jeu : une locomotive dans un labyrinthe de rails, poursuivie par des bugs.', 'The game: a locomotive in a maze of tracks, chased by bugs.')" />
      </div>

      <footer class="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-creme/15 px-4 py-2 text-[11px] text-creme/70">
        <span>{{ t('Composte les billets. Le Wi-Fi patche les bugs : renvoie-les au serveur.', 'Punch every ticket. Wi-Fi patches the bugs: send them back to the server.') }}</span>
        <span v-for="bug in BUGS" :key="bug.code" class="flex items-center gap-1">
          <span class="inline-block size-2.5" :style="{ background: bug.b }" aria-hidden="true" />{{ bug.code }} {{ t(bug.nom, bug.nom_en) }}
        </span>
        <span class="hidden sm:inline">{{ t('Flèches / ZQSD · P pause · M son · Échap fermer', 'Arrows / WASD · P pause · M sound · Esc close') }}</span>
      </footer>
    </div>
  </Transition>
</template>

<style scoped>
.bouton {
  border: 1px solid var(--color-ambre);
  padding: 0.15rem 0.6rem;
  font-size: 0.75rem;
  text-transform: uppercase;
  color: var(--color-ambre);
}
.bouton.bg-ambre {
  color: var(--color-noir);
}
.bouton:hover {
  background: var(--color-ambre);
  color: var(--color-noir);
}
.voyant {
  display: inline-block;
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 999px;
  box-shadow: 0 0 8px currentColor;
  animation: voyant 1.2s steps(2) infinite;
}
@keyframes voyant {
  50% {
    opacity: 0.35;
  }
}
.ecran {
  touch-action: none; /* le doigt dirige la loco, il ne fait pas défiler la page */
  user-select: none;
}
/* Effet écran cathodique : lignes de balayage et vignettage */
.ecran::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    repeating-linear-gradient(to bottom, rgb(0 0 0 / 0.18) 0 1px, transparent 1px 3px),
    radial-gradient(ellipse at center, transparent 55%, rgb(0 0 0 / 0.55) 100%);
  mix-blend-mode: multiply;
}
.ecran canvas {
  image-rendering: pixelated;
  filter: drop-shadow(0 0 18px rgb(242 179 61 / 0.12));
}
.jeu-enter-active,
.jeu-leave-active {
  transition: opacity 0.25s, transform 0.25s;
}
.jeu-enter-from,
.jeu-leave-to {
  opacity: 0;
  transform: scale(1.02);
}
.bandeau-enter-active,
.bandeau-leave-active {
  transition: opacity 0.3s;
}
.bandeau-enter-from,
.bandeau-leave-to {
  opacity: 0;
}
</style>
