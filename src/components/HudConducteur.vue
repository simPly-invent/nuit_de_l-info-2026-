<script setup>
import { ref } from 'vue'
import { TresCanvas } from '@tresjs/core'
import ModeleOuForme from './ModeleOuForme.vue'
defineProps({ message: { type: String, default: '' }, mode: { type: String, default: 'bavard' }, conducteur: { type: String, default: null } })
const emit = defineEmits(['mode'])
const ouvert = ref(false)
const modes = [
  { id: 'bavard', nom: 'Bavard', detail: 'Commentaires et anecdotes' },
  { id: 'discret', nom: 'Discret', detail: 'Seulement les objets' },
  { id: 'silencieux', nom: 'Silencieux', detail: 'Petite sieste' },
]
function choisir(mode) { emit('mode', mode); ouvert.value = false }
</script>

<template>
  <section class="hud-chef absolute bottom-3 left-3 z-30 flex max-w-[calc(100vw-1.5rem)] items-end gap-3 sm:bottom-5 sm:left-5 sm:max-w-[min(64rem,calc(100vw-2.5rem))]" aria-label="Assistant conducteur">
    <div class="relative shrink-0">
      <button type="button" class="group relative block size-[5.5rem] overflow-hidden border-2 border-ambre bg-[#173b5b] shadow-[4px_4px_0_#111] outline-none transition hover:-translate-y-1 hover:border-creme focus-visible:ring-4 focus-visible:ring-ambre sm:size-32" :aria-expanded="ouvert" aria-haspopup="menu" :aria-label="`Chef de bord, mode ${mode}. Choisir le mode`" @click="ouvert = !ouvert">
        <TresCanvas class="pointer-events-none absolute inset-0" clear-color="#183f60" aria-hidden="true">
          <TresPerspectiveCamera :position="[0, 1.64, 1.65]" :fov="25" />
          <TresAmbientLight :intensity="2" />
          <TresDirectionalLight :position="[2, 4, 3]" :intensity="2.5" />
          <TresGroup :position="[0, 0, 0]">
            <ModeleOuForme :url="conducteur">
              <TresMesh :position="[0, 0.72, 0]"><TresCylinderGeometry :args="[0.25, 0.34, 1.42, 20]" /><TresMeshStandardMaterial color="#244f43" /></TresMesh>
              <TresMesh :position="[0, 1.62, 0.03]"><TresSphereGeometry :args="[0.2, 24, 24]" /><TresMeshStandardMaterial color="#e7b98f" /></TresMesh>
              <TresMesh :position="[0, 1.84, 0.03]"><TresCylinderGeometry :args="[0.23, 0.23, 0.12, 20]" /><TresMeshStandardMaterial color="#173b5b" /></TresMesh>
            </ModeleOuForme>
          </TresGroup>
        </TresCanvas>
        <span v-if="message && mode !== 'silencieux'" class="bouche absolute left-1/2 top-[57%] z-[1] h-[3px] w-2 -translate-x-1/2 rounded-full bg-[#542c27]" aria-hidden="true"></span>
        <span v-if="mode === 'silencieux'" class="absolute right-1 top-1 bg-noir/70 px-1 text-xs text-creme">Zz</span>
        <span v-else-if="message" class="absolute right-1 top-1 size-2 rounded-full bg-ambre shadow-[0_0_8px_#e9b84e]" aria-hidden="true"></span>
      </button>
      <div v-if="ouvert" class="absolute bottom-full left-0 mb-3 w-64 border-2 border-ambre bg-[#14251f] p-2 shadow-[5px_5px_0_#111]" role="menu" aria-label="Mode du conducteur">
        <p class="px-2 pb-2 font-mono text-[10px] uppercase tracking-widest text-ambre">Choisissez son humeur</p>
        <button v-for="m in modes" :key="m.id" type="button" role="menuitemradio" :aria-checked="mode === m.id" class="mb-1 flex min-h-12 w-full items-center justify-between gap-3 border border-transparent px-3 py-2 text-left text-creme hover:border-ambre hover:bg-[#263b31] focus-visible:border-ambre focus-visible:outline-none" :class="mode === m.id ? 'border-ambre bg-[#263b31]' : ''" @click="choisir(m.id)">
          <span><span class="block font-mono text-xs font-bold uppercase">{{ m.nom }}</span><span class="text-xs text-creme/70">{{ m.detail }}</span></span>
          <span v-if="mode === m.id" class="text-ambre" aria-hidden="true">✓</span>
        </button>
      </div>
    </div>
    <div v-if="message && mode !== 'silencieux'" class="min-h-[5.5rem] min-w-0 flex-1 whitespace-pre-line border-2 border-ambre bg-[#14251f]/[.97] px-4 py-3 font-mono text-sm leading-relaxed text-creme shadow-[4px_4px_0_#111] sm:min-h-32 sm:px-6 sm:py-5 sm:text-base" role="status" aria-live="polite">{{ message }}</div>
  </section>
</template>

<style scoped>
.bouche { animation: parler .16s ease-in-out infinite alternate; }
@keyframes parler { from { height: 2px; } to { height: 7px; } }
</style>
