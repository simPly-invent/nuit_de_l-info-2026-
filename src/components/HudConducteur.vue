<script setup>
import { ref, computed, watch } from 'vue'
import { TresCanvas } from '@tresjs/core'
import ConducteurAnime from './ConducteurAnime.vue'
import ChatMascotte from './ChatMascotte.vue'
import { t } from '../voyage.js'
const props = defineProps({ message: { type: String, default: '' }, mode: { type: String, default: 'bavard' }, conducteur: { type: String, default: null }, avec3d: { type: Boolean, default: true } })
const emit = defineEmits(['mode'])

// Le buste 3D animé (ConducteurAnime.vue) : il parle et réagit à chaque nouveau message, fait la sieste en mode silencieux
const parole = ref(0)
const duree = computed(() => Math.min(4, Math.max(1.2, props.message.length * 0.045)))
watch(() => props.message, (m) => { if (m && props.mode !== 'silencieux') parole.value++ })
const sansModele = ref(false)
const ouvert = ref(false)
const modes = computed(() => [
  { id: 'bavard', nom: t('Bavard', 'Chatty'), detail: t('Commentaires et anecdotes', 'Comments and anecdotes') },
  { id: 'discret', nom: t('Discret', 'Discreet'), detail: t('Seulement les objets', 'Objects only') },
  { id: 'silencieux', nom: t('Silencieux', 'Silent'), detail: t('Petite sieste', 'Taking a nap') },
])
const nomMode = computed(() => modes.value.find((m) => m.id === props.mode)?.nom)
function choisir(mode) { emit('mode', mode); ouvert.value = false }

// Chat : on pose une question au chef de bord (ChatMascotte.vue, réponses du RAG)
const chatOuvert = ref(false)
const conversation = ref([])
function basculerChat() { chatOuvert.value = !chatOuvert.value; ouvert.value = false }
</script>

<template>
  <section class="hud-chef absolute bottom-3 left-3 z-30 flex max-w-[calc(100vw-1.5rem)] items-end gap-3 sm:bottom-5 sm:left-5 sm:max-w-[min(64rem,calc(100vw-2.5rem))]" :aria-label="t('Assistant conducteur', 'Driver assistant')">
    <div class="relative shrink-0">
      <button type="button" class="group relative block size-[5.5rem] overflow-hidden border-2 border-accent bg-[#173b5b] shadow-[4px_4px_0_#111] outline-none transition hover:-translate-y-1 hover:border-creme focus-visible:ring-4 focus-visible:ring-ambre sm:size-32" :aria-expanded="ouvert" aria-haspopup="menu" :aria-label="t(`Chef de bord, mode ${nomMode}. Choisir le mode`, `Train manager, ${nomMode} mode. Choose the mode`)" @click="ouvert = !ouvert">
        <!-- Buste 3D animé (sans 3D : juste le nom) -->
        <TresCanvas v-if="avec3d" class="pointer-events-none absolute inset-0" clear-color="#183f60" aria-hidden="true">
          <TresPerspectiveCamera :position="[0, 1.68, 2.2]" :fov="30" :look-at="[0, 1.66, 0]" />
          <TresAmbientLight :intensity="2" />
          <TresDirectionalLight :position="[2, 4, 3]" :intensity="2.5" />
          <ConducteurAnime v-if="!sansModele" :url="conducteur" :parole="parole" :duree="duree" :endormi="mode === 'silencieux'" @absent="sansModele = true" />
          <!-- Forme de secours si le modèle manque -->
          <TresGroup v-else>
            <TresMesh :position="[0, 0.72, 0]"><TresCylinderGeometry :args="[0.25, 0.34, 1.42, 20]" /><TresMeshStandardMaterial color="#244f43" /></TresMesh>
            <TresMesh :position="[0, 1.62, 0.03]"><TresSphereGeometry :args="[0.2, 24, 24]" /><TresMeshStandardMaterial color="#e7b98f" /></TresMesh>
            <TresMesh :position="[0, 1.84, 0.03]"><TresCylinderGeometry :args="[0.23, 0.23, 0.12, 20]" /><TresMeshStandardMaterial color="#173b5b" /></TresMesh>
          </TresGroup>
        </TresCanvas>
        <span v-else class="absolute inset-0 grid place-items-center p-1 text-center font-mono text-[10px] uppercase text-creme sm:text-xs" aria-hidden="true">{{ t('Chef de bord', 'Train manager') }}</span>
        <span v-if="mode === 'silencieux'" class="absolute right-1 top-1 bg-noir/70 px-1 text-xs text-creme">Zz</span>
        <span v-else-if="message" class="absolute right-1 top-1 size-2 rounded-full bg-ambre shadow-[0_0_8px_#e9b84e]" aria-hidden="true"></span>
      </button>
      <!-- Ouvre le chat (au-dessus du chef de bord) -->
      <button v-if="!chatOuvert" type="button" class="absolute bottom-full left-0 mb-3 flex items-center gap-2 whitespace-nowrap border-2 border-noir bg-ambre px-3 py-2 font-mono text-xs font-bold uppercase text-noir shadow-[3px_3px_0_#111] transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-accent focus-visible:outline-none sm:text-sm" @click="basculerChat">
        <span aria-hidden="true">💬</span>{{ t('Poser une question', 'Ask a question') }}
      </button>
      <div v-if="ouvert" class="absolute bottom-full left-0 mb-3 w-64 border-2 border-accent bg-papier p-2 shadow-[5px_5px_0_#111]" role="menu" :aria-label="t('Mode du conducteur', 'Driver mode')">
        <p class="px-2 pb-2 font-mono text-[10px] uppercase tracking-widest text-accent">{{ t('Choisissez son humeur', 'Pick a mood') }}</p>
        <button v-for="m in modes" :key="m.id" type="button" role="menuitemradio" :aria-checked="mode === m.id" class="mb-1 flex min-h-12 w-full items-center justify-between gap-3 border border-transparent px-3 py-2 text-left text-encre hover:border-accent hover:bg-fond focus-visible:border-accent focus-visible:outline-none" :class="mode === m.id ? 'border-accent bg-fond' : ''" @click="choisir(m.id)">
          <span><span class="block font-mono text-xs font-bold uppercase">{{ m.nom }}</span><span class="text-xs text-encre/70">{{ m.detail }}</span></span>
          <span v-if="mode === m.id" class="text-accent" aria-hidden="true">✓</span>
        </button>
      </div>
    </div>
    <ChatMascotte v-if="chatOuvert" :messages="conversation" @fermer="chatOuvert = false" @parle="parole++" />
    <div v-else-if="message && mode !== 'silencieux'" class="min-h-[5.5rem] min-w-0 flex-1 whitespace-pre-line border-2 border-accent bg-papier/95 px-4 py-3 font-mono text-sm leading-relaxed text-encre shadow-[4px_4px_0_#111] sm:min-h-32 sm:px-6 sm:py-5 sm:text-base" role="status" aria-live="polite">{{ message }}</div>
  </section>
</template>
