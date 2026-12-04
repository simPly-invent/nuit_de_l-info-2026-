<script setup>
import { ref, nextTick, onMounted } from 'vue'
import { demanderMascotte } from '../rag.js'
import { t, langue } from '../voyage.js'

// Chat avec le chef de bord : on lui pose une question, il répond avec le RAG (src/rag.js).
// La conversation est gardée par HudConducteur (prop messages) : elle reste en passant d'un wagon à l'autre.
const props = defineProps({ messages: { type: Array, required: true } }) // [{ de: 'visiteur' | 'chef', texte, erreur? }]
const emit = defineEmits(['fermer', 'parle'])

const question = ref('')
const attente = ref(false)
const champ = ref(null)
const fil = ref(null)

async function defiler() {
  await nextTick()
  fil.value?.scrollTo({ top: fil.value.scrollHeight, behavior: 'smooth' })
}

async function envoyer() {
  const texte = question.value.trim()
  if (!texte || attente.value) return
  props.messages.push({ de: 'visiteur', texte })
  question.value = ''
  attente.value = true
  defiler()
  try {
    const reponse = await demanderMascotte(texte, langue.value)
    props.messages.push({ de: 'chef', texte: reponse || t("Je ne sais pas.", "I don't know.") })
  } catch {
    props.messages.push({
      de: 'chef',
      erreur: true,
      texte: t(
        'Oups, ma radio ne capte plus… Réessayez dans un instant.',
        'Oops, my radio lost the signal… Try again in a moment.',
      ),
    })
  }
  attente.value = false
  emit('parle')
  defiler()
  nextTick(() => champ.value?.focus())
}

onMounted(() => {
  champ.value?.focus()
  defiler()
})
</script>

<template>
  <!-- @keydown.stop / @keyup.stop : taper une question ne fait pas avancer le visiteur (Visiteur.vue écoute le clavier) -->
  <div
    class="flex max-h-[min(26rem,55vh)] min-w-0 flex-1 flex-col border-2 border-accent bg-papier/95 font-mono text-sm text-encre shadow-[4px_4px_0_#111]"
    role="dialog"
    :aria-label="t('Discussion avec le chef de bord', 'Chat with the train manager')"
    @keydown.stop="$event.key === 'Escape' && emit('fermer')"
    @keyup.stop
  >
    <header class="flex items-center justify-between gap-3 border-b-2 border-accent px-4 py-2">
      <p class="text-[11px] tracking-widest text-accent uppercase">{{ t('Questions au chef de bord', 'Ask the train manager') }}</p>
      <button
        type="button"
        class="grid size-8 place-items-center border border-transparent text-lg hover:border-accent focus-visible:border-accent focus-visible:outline-none"
        :aria-label="t('Fermer la discussion', 'Close the chat')"
        @click="emit('fermer')"
      >
        ×
      </button>
    </header>

    <ol ref="fil" class="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
      <li v-if="!messages.length" class="text-encre/70">
        {{ t('Une question sur une invention du voyage ? Demandez-moi !', 'A question about an invention on this journey? Ask me!') }}
      </li>
      <li v-for="(m, i) in messages" :key="i" class="flex" :class="m.de === 'visiteur' ? 'justify-end' : 'justify-start'">
        <p
          class="max-w-[85%] px-3 py-2 leading-relaxed whitespace-pre-line"
          :class="m.de === 'visiteur' ? 'bg-accent text-papier' : m.erreur ? 'border border-dashed border-accent text-encre/80' : 'border border-accent bg-fond'"
        >
          <span class="sr-only">{{ m.de === 'visiteur' ? t('Vous :', 'You:') : t('Chef de bord :', 'Train manager:') }}</span>
          {{ m.texte }}
        </p>
      </li>
      <li v-if="attente" class="animate-pulse text-encre/70">{{ t('Le chef de bord réfléchit…', 'The train manager is thinking…') }}</li>
    </ol>

    <form class="flex gap-2 border-t-2 border-accent p-2" @submit.prevent="envoyer">
      <label class="sr-only" for="question-chef">{{ t('Votre question', 'Your question') }}</label>
      <input
        id="question-chef"
        ref="champ"
        v-model="question"
        type="text"
        maxlength="500"
        autocomplete="off"
        class="min-w-0 flex-1 border border-accent bg-fond px-3 py-2 text-encre placeholder:text-encre/50 focus-visible:ring-2 focus-visible:ring-ambre focus-visible:outline-none"
        :placeholder="t('Ex. : À quoi sert le graphène ?', 'E.g.: What is graphene used for?')"
      />
      <button
        type="submit"
        class="border-2 border-accent bg-accent px-4 py-2 text-xs text-papier uppercase disabled:opacity-50"
        :disabled="attente || !question.trim()"
      >
        {{ t('Envoyer', 'Send') }}
      </button>
    </form>
  </div>
</template>
