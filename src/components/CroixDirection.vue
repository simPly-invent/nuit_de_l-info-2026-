<script setup>
import { t } from '../voyage.js'
// Flèches à l'écran pour les écrans tactiles. Elles envoient les mêmes codes que ZQSD.
const emit = defineEmits(['appui', 'relache'])

const BOUTONS = [
  { code: 'KeyW', label: ['Avancer', 'Move forward'], place: 'col-start-2 row-start-1', sens: 'rotate-0' },
  { code: 'KeyA', label: ['Aller à gauche', 'Move left'], place: 'col-start-1 row-start-2', sens: '-rotate-90' },
  { code: 'KeyD', label: ['Aller à droite', 'Move right'], place: 'col-start-3 row-start-2', sens: 'rotate-90' },
  { code: 'KeyS', label: ['Reculer', 'Move back'], place: 'col-start-2 row-start-3', sens: 'rotate-180' },
]
</script>

<template>
  <div class="grid grid-cols-3 grid-rows-3 gap-1 select-none">
    <button
      v-for="bouton in BOUTONS"
      :key="bouton.code"
      type="button"
      :aria-label="t(...bouton.label)"
      :class="bouton.place"
      class="grid size-14 touch-none place-items-center border-2 border-accent bg-papier text-accent active:bg-accent active:text-papier"
      @pointerdown="emit('appui', bouton.code)"
      @pointerup="emit('relache', bouton.code)"
      @pointerleave="emit('relache', bouton.code)"
      @pointercancel="emit('relache', bouton.code)"
      @contextmenu.prevent
    >
      <svg viewBox="0 0 10 10" class="size-4" :class="bouton.sens" aria-hidden="true">
        <path d="M5 1 9 8H1Z" fill="currentColor" />
      </svg>
    </button>
  </div>
</template>
