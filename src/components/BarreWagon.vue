<script setup>
import { t } from '../voyage.js'
import AppLogo from './AppLogo.vue'

defineProps({
  wagon: { type: Object, required: true },
  numero: { type: Number, required: true },
  total: { type: Number, required: true },
})
const emit = defineEmits(['liste'])
</script>

<template>
  <header
    class="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-rouge bg-papier px-4 py-2 font-mono text-accent sm:h-11 sm:flex-nowrap sm:py-0"
  >
    <AppLogo class="hidden text-xl sm:block" />
    <!-- Sur téléphone, le titre passe sur sa propre ligne -->
    <h1 class="order-last w-full truncate text-xs tracking-widest uppercase sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:text-sm">
      Wagon {{ numero }}/{{ total }} · {{ wagon.debut }} – {{ wagon.fin }} ·
      {{ wagon.periode === 'futur' ? t('Partie imaginée', 'Imagined part') : t('Partie réelle', 'Real part') }}
    </h1>
    <button
      type="button"
      aria-haspopup="dialog"
      class="shrink-0 border border-accent px-2 py-1 text-xs uppercase hover:bg-accent hover:text-papier"
      @click="emit('liste')"
    >
      {{ t('Liste des objets', 'Object list') }}
    </button>
    <RouterLink to="/" class="shrink-0 border border-accent px-2 py-1 text-xs uppercase hover:bg-accent hover:text-papier">
      {{ t('Descendre en gare', 'Get off at the station') }}
    </RouterLink>
  </header>
</template>
