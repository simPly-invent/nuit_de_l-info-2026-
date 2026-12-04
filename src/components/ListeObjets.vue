<script setup>
import { t, traduit } from '../voyage.js'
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
    class="m-auto w-[min(32rem,calc(100%-2rem))] border-2 border-encre bg-papier p-6 text-encre backdrop:bg-noir/75"
    @close="emit('fermer')"
  >
    <div class="flex items-start justify-between gap-4">
      <h2 id="titre-liste" class="font-titre text-3xl font-extrabold uppercase">{{ t('Objets du wagon', 'Objects in this wagon') }}</h2>
      <button type="button" :aria-label="t('Fermer la liste', 'Close the list')" class="px-2 text-xl" @click="dialogue.close()">✕</button>
    </div>

    <ul class="mt-4 border-t-2 border-encre">
      <li v-for="objet in objets" :key="objet.id" class="border-b border-encre">
        <button
          type="button"
          class="flex w-full items-baseline justify-between gap-4 py-3 text-left hover:bg-fond"
          @click="emit('choisir', objet.id)"
        >
          <span class="font-semibold">{{ traduit(objet.nom, objet.nom_en) }}</span>
          <span class="font-mono text-sm text-accent">{{ objet.annee }}</span>
        </button>
      </li>
    </ul>

    <nav :aria-label="t('Changer de wagon', 'Change wagon')" class="mt-6 flex flex-wrap justify-between gap-3 font-mono text-sm uppercase">
      <RouterLink :to="precedent ? `/wagon/${precedent.id}` : '/'" class="underline underline-offset-4">
        ← {{ precedent ? `Wagon ${precedent.debut} – ${precedent.fin}` : t('Retour en gare', 'Back to the station') }}
      </RouterLink>
      <RouterLink :to="suivant ? `/wagon/${suivant.id}` : '/'" class="underline underline-offset-4">
        {{ suivant ? `Wagon ${suivant.debut} – ${suivant.fin}` : t('Terminus : la gare', 'Terminus: the station') }} →
      </RouterLink>
    </nav>
  </dialog>
</template>
