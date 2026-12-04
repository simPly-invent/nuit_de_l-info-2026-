<script setup>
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
    class="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-rouge bg-tableau px-4 py-2 font-mono text-ambre sm:h-11 sm:flex-nowrap sm:py-0"
  >
    <AppLogo class="hidden text-xl sm:block" />
    <!-- Sur téléphone, le titre passe sur sa propre ligne -->
    <h1 class="order-last w-full truncate text-xs tracking-widest uppercase sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:text-sm">
      Wagon {{ numero }}/{{ total }} · {{ wagon.debut }} – {{ wagon.fin }} · Partie
      {{ wagon.periode === 'futur' ? 'imaginée' : 'réelle' }}
    </h1>
    <button
      type="button"
      aria-haspopup="dialog"
      class="shrink-0 border border-ambre px-2 py-1 text-xs uppercase hover:bg-ambre hover:text-tableau"
      @click="emit('liste')"
    >
      Liste des objets
    </button>
    <RouterLink to="/" class="shrink-0 border border-ambre px-2 py-1 text-xs uppercase hover:bg-ambre hover:text-tableau">
      Descendre en gare
    </RouterLink>
  </header>
</template>
