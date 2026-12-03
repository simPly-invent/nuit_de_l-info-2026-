<script setup>
import { ref, onMounted } from 'vue'

// Équivalent clavier de la scène 3D : les objets du wagon et les portes
defineProps({
  objets: { type: Array, required: true },
  precedent: { type: Object, default: null }, // wagon voisin, ou null = la gare
  suivant: { type: Object, default: null },
})
const emit = defineEmits(['choisir', 'fermer'])

const dialogue = ref(null)
// showModal : fenêtre par-dessus la page, focus piégé dedans, Échap la ferme
onMounted(() => dialogue.value.showModal())
</script>

<template>
  <dialog
    ref="dialogue"
    aria-labelledby="titre-liste"
    class="m-auto w-[min(32rem,calc(100%-2rem))] border-2 border-noir bg-creme p-6 text-noir backdrop:bg-noir/75"
    @close="emit('fermer')"
  >
    <div class="flex items-start justify-between gap-4">
      <h2 id="titre-liste" class="font-titre text-3xl font-extrabold uppercase">Objets du wagon</h2>
      <button type="button" aria-label="Fermer la liste" class="px-2 text-xl" @click="dialogue.close()">✕</button>
    </div>

    <ul class="mt-4 border-t-2 border-noir">
      <li v-for="objet in objets" :key="objet.id" class="border-b border-noir">
        <button
          type="button"
          class="flex w-full items-baseline justify-between gap-4 py-3 text-left hover:bg-billet"
          @click="emit('choisir', objet.id)"
        >
          <span class="font-semibold">{{ objet.nom }}</span>
          <span class="font-mono text-sm text-vert">{{ objet.annee }}</span>
        </button>
      </li>
    </ul>

    <nav aria-label="Changer de wagon" class="mt-6 flex flex-wrap justify-between gap-3 font-mono text-sm uppercase">
      <RouterLink :to="precedent ? `/wagon/${precedent.id}` : '/'" class="underline underline-offset-4">
        ← {{ precedent ? `Wagon ${precedent.debut} – ${precedent.fin}` : 'Retour en gare' }}
      </RouterLink>
      <RouterLink :to="suivant ? `/wagon/${suivant.id}` : '/'" class="underline underline-offset-4">
        {{ suivant ? `Wagon ${suivant.debut} – ${suivant.fin}` : 'Terminus : la gare' }} →
      </RouterLink>
    </nav>
  </dialog>
</template>
