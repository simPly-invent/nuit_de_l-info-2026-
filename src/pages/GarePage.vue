<script setup>
import { ref, onMounted } from 'vue'
import { getWagons } from '../api.js'
import AppLogo from '../components/AppLogo.vue'

const wagons = ref([])
const chargement = ref(true)
const erreur = ref('')

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    wagons.value = await getWagons()
  } catch (e) {
    console.error(e)
    erreur.value = 'Impossible de charger les départs : le serveur ne répond pas.'
  } finally {
    chargement.value = false
  }
}

onMounted(charger)
</script>

<template>
  <main class="mx-auto max-w-3xl px-5 py-14 sm:py-20">
    <h1><AppLogo class="block text-6xl leading-none sm:text-8xl" /></h1>
    <p class="mt-5 max-w-xl text-lg">
      Un train-musée qui traverse quarante ans de réussites humaines, un wagon par époque : inventions réelles de
      2006 à 2026, imaginées de 2027 à 2046.
    </p>

    <RouterLink
      v-if="wagons.length"
      :to="`/wagon/${wagons[0].id}`"
      class="mt-8 inline-block border-2 border-noir bg-vert px-6 py-3 font-mono text-lg font-bold text-creme uppercase hover:bg-noir"
    >
      Monter à bord
    </RouterLink>
    <RouterLink to="/connexion" class="mt-8 ml-5 inline-block font-mono text-sm uppercase underline underline-offset-4">
      Se connecter
    </RouterLink>

    <section aria-labelledby="titre-departs" class="mt-14 bg-tableau font-mono text-creme">
      <h2 id="titre-departs" class="border-b-2 border-rouge px-4 py-2 text-sm tracking-widest text-ambre uppercase">
        Départs
      </h2>

      <p v-if="chargement" role="status" class="px-4 py-4 text-ambre">Chargement des départs…</p>

      <div v-else-if="erreur" role="alert" class="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <p>{{ erreur }}</p>
        <button type="button" class="border border-ambre px-3 py-1 text-ambre uppercase" @click="charger">
          Réessayer
        </button>
      </div>

      <p v-else-if="!wagons.length" class="px-4 py-4">Aucun départ prévu.</p>

      <ol v-else>
        <li v-for="wagon in wagons" :key="wagon.id" class="border-b border-creme/15 last:border-b-0">
          <RouterLink
            :to="`/wagon/${wagon.id}`"
            class="grid grid-cols-[auto_1fr_auto] items-baseline gap-4 px-4 py-3 hover:bg-noir"
          >
            <span class="text-ambre">{{ wagon.debut }} – {{ wagon.fin }}</span>
            <span class="truncate font-sans">{{ wagon.titre }}</span>
            <span class="text-xs text-ambre uppercase">{{ wagon.periode === 'futur' ? 'Imaginé' : 'Réel' }}</span>
          </RouterLink>
        </li>
      </ol>
    </section>
  </main>
</template>
