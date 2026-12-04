<script setup>
import { ref, onMounted } from 'vue'
import { getObjet } from '../api.js'

const props = defineProps({
  objetId: { type: [Number, String], required: true },
})
const emit = defineEmits(['fermer'])

const dialogue = ref(null)
const objet = ref(null)
const erreur = ref('')
const imageCassee = ref(false)

onMounted(async () => {
  dialogue.value.showModal()
  try {
    objet.value = await getObjet(props.objetId)
  } catch (e) {
    console.error(e)
    erreur.value = "Impossible de charger ce billet : le serveur ne répond pas."
  }
})
</script>

<template>
  <!-- ::backdrop (le fond derrière la fenêtre) assombrit la scène -->
  <dialog
    ref="dialogue"
    aria-label="Billet d'exposition"
    class="m-auto w-[min(36rem,calc(100%-2rem))] border-2 border-noir bg-billet p-6 text-noir [border-left-style:dashed] backdrop:bg-noir/75 sm:p-8"
    @close="emit('fermer')"
  >
    <div class="flex items-start justify-between gap-4">
      <p class="font-mono text-xs tracking-widest uppercase">Billet d'exposition</p>
      <button type="button" aria-label="Fermer le billet" class="-mt-1 px-2 text-xl" @click="dialogue.close()">✕</button>
    </div>

    <p v-if="erreur" role="alert" class="mt-4 border-l-4 border-rouge pl-3">{{ erreur }}</p>
    <p v-else-if="!objet" role="status" class="mt-4 font-mono text-sm">Chargement…</p>

    <template v-else>
      <h2 class="mt-2 font-titre text-4xl leading-none font-extrabold uppercase sm:text-5xl">{{ objet.nom }}</h2>

      <p class="mt-4 flex gap-2 font-mono text-xs uppercase">
        <span class="bg-vert px-2 py-1 text-billet">{{ objet.annee }}</span>
        <span class="bg-vert px-2 py-1 text-billet">{{ objet.periode === 'futur' ? 'Imaginé' : 'Réel' }}</span>
      </p>

      <!-- Image + crédit obligatoire (auteur, licence) ; cachée si elle ne se charge pas -->
      <figure v-if="objet.image && !imageCassee" class="mt-5">
        <img
          :src="objet.image.url"
          :alt="objet.nom"
          class="max-h-64 w-full border border-noir bg-creme object-contain"
          @error="imageCassee = true"
        />
        <figcaption class="mt-1 font-mono text-[11px] leading-snug">
          {{ objet.image.credit }}
          <a
            v-if="objet.image.page"
            :href="objet.image.page"
            target="_blank"
            rel="noopener noreferrer"
            class="text-vert underline underline-offset-2"
          >
            Voir la page de l'image<span class="sr-only"> (nouvel onglet)</span>
          </a>
        </figcaption>
      </figure>

      <p class="mt-5 leading-relaxed">{{ objet.description }}</p>

      <h3 class="mt-6 border-t-2 border-noir pt-3 font-mono text-xs tracking-widest uppercase">Sources</h3>
      <ul v-if="objet.sources.length" class="mt-2 space-y-1">
        <li v-for="source in objet.sources" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer" class="text-vert underline underline-offset-2">
            {{ source.title || source.url }}<span class="sr-only"> (nouvel onglet)</span>
          </a>
        </li>
      </ul>
      <p v-else class="mt-2 text-sm">
        {{ objet.periode === 'futur' ? 'Aucune : cette invention est imaginée.' : 'Aucune source indiquée.' }}
      </p>
    </template>
  </dialog>
</template>
