<script setup>
import { t, traduit } from '../voyage.js'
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
    erreur.value = t(
      'Impossible de charger ce billet : le serveur ne répond pas.',
      'Could not load this ticket: the server is not responding.',
    )
  }
})
</script>

<template>
  <!-- ::backdrop (le fond derrière la fenêtre) assombrit la scène -->
  <dialog
    ref="dialogue"
    :aria-label="t('Billet d\'exposition', 'Exhibition ticket')"
    class="m-auto w-[min(36rem,calc(100%-2rem))] border-2 border-encre bg-papier p-6 text-encre [border-left-style:dashed] backdrop:bg-noir/75 sm:p-8"
    @close="emit('fermer')"
  >
    <div class="flex items-start justify-between gap-4">
      <p class="font-mono text-xs tracking-widest uppercase">{{ t("Billet d'exposition", 'Exhibition ticket') }}</p>
      <button type="button" :aria-label="t('Fermer le billet', 'Close the ticket')" class="-mt-1 px-2 text-xl" @click="dialogue.close()">✕</button>
    </div>

    <p v-if="erreur" role="alert" class="mt-4 border-l-4 border-rouge pl-3">{{ erreur }}</p>
    <p v-else-if="!objet" role="status" class="mt-4 font-mono text-sm">{{ t('Chargement…', 'Loading…') }}</p>

    <template v-else>
      <h2 class="mt-2 font-titre text-4xl leading-none font-extrabold uppercase sm:text-5xl">{{ traduit(objet.nom, objet.nom_en) }}</h2>

      <p class="mt-4 flex gap-2 font-mono text-xs uppercase">
        <span class="bg-accent px-2 py-1 text-papier">{{ objet.annee }}</span>
        <span class="bg-accent px-2 py-1 text-papier">{{ objet.periode === 'futur' ? t('Imaginé', 'Imagined') : t('Réel', 'Real') }}</span>
      </p>

      <!-- Image + crédit obligatoire (auteur, licence) ; cachée si elle ne se charge pas -->
      <figure v-if="objet.image && !imageCassee" class="mt-5">
        <img
          :src="objet.image.url"
          :alt="traduit(objet.nom, objet.nom_en)"
          class="max-h-64 w-full border border-encre bg-fond object-contain"
          @error="imageCassee = true"
        />
        <figcaption class="mt-1 font-mono text-[11px] leading-snug">
          {{ objet.image.credit }}
          <a
            v-if="objet.image.page"
            :href="objet.image.page"
            target="_blank"
            rel="noopener noreferrer"
            class="text-accent underline underline-offset-2"
          >
            {{ t("Voir la page de l'image", 'View the image page') }}<span class="sr-only"> {{ t('(nouvel onglet)', '(new tab)') }}</span>
          </a>
        </figcaption>
      </figure>

      <p class="mt-5 leading-relaxed">{{ traduit(objet.description, objet.description_en) }}</p>

      <h3 class="mt-6 border-t-2 border-encre pt-3 font-mono text-xs tracking-widest uppercase">Sources</h3>
      <ul v-if="objet.sources.length" class="mt-2 space-y-1">
        <li v-for="source in objet.sources" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer" class="text-accent underline underline-offset-2">
            {{ traduit(source.title, source.title_en) || source.url }}<span class="sr-only"> {{ t('(nouvel onglet)', '(new tab)') }}</span>
          </a>
        </li>
      </ul>
      <p v-else class="mt-2 text-sm">
        {{
          objet.periode === 'futur'
            ? t('Aucune : cette invention est imaginée.', 'None: this invention is imagined.')
            : t('Aucune source indiquée.', 'No source given.')
        }}
      </p>
    </template>
  </dialog>
</template>
