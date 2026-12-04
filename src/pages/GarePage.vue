<script setup>
import { t, traduit } from '../voyage.js'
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
    erreur.value = t(
      'Impossible de charger les départs : le serveur ne répond pas.',
      'Could not load departures: the server is not responding.',
    )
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
      {{
        t(
          'Un train-musée qui traverse quarante ans de réussites humaines, un wagon par époque : inventions réelles de 2006 à 2026, imaginées de 2027 à 2046.',
          'A museum train travelling through forty years of human achievements, one wagon per era: real inventions from 2006 to 2026, imagined ones from 2027 to 2046.',
        )
      }}
    </p>

    <div class="mt-8 flex flex-wrap gap-4">
      <RouterLink
        to="/readme"
        class="inline-block border-2 border-noir bg-creme px-6 py-3 font-mono text-lg font-bold text-noir uppercase hover:bg-noir hover:text-creme"
      >
        README
      </RouterLink>
      <RouterLink
        v-if="wagons.length"
        :to="`/wagon/${wagons[0].id}`"
        class="inline-block border-2 border-noir bg-vert px-6 py-3 font-mono text-lg font-bold text-creme uppercase hover:bg-noir"
      >
        {{ t('Monter à bord', 'All aboard') }}
      </RouterLink>
    </div>

    <section aria-labelledby="titre-departs" class="mt-14 bg-tableau font-mono text-creme">
      <h2 id="titre-departs" class="border-b-2 border-rouge px-4 py-2 text-sm tracking-widest text-ambre uppercase">
        {{ t('Départs', 'Departures') }}
      </h2>

      <p v-if="chargement" role="status" class="px-4 py-4 text-ambre">{{ t('Chargement des départs…', 'Loading departures…') }}</p>

      <div v-else-if="erreur" role="alert" class="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <p>{{ erreur }}</p>
        <button type="button" class="border border-ambre px-3 py-1 text-ambre uppercase" @click="charger">
          {{ t('Réessayer', 'Retry') }}
        </button>
      </div>

      <p v-else-if="!wagons.length" class="px-4 py-4">{{ t('Aucun départ prévu.', 'No departures scheduled.') }}</p>

      <ol v-else>
        <li v-for="wagon in wagons" :key="wagon.id" class="border-b border-creme/15 last:border-b-0">
          <RouterLink
            :to="`/wagon/${wagon.id}`"
            class="grid grid-cols-[auto_1fr_auto] items-baseline gap-4 px-4 py-3 hover:bg-noir"
          >
            <span class="text-ambre">{{ wagon.debut }} – {{ wagon.fin }}</span>
            <span class="truncate font-sans">{{ traduit(wagon.titre, wagon.titre_en) }}</span>
            <span class="text-xs text-ambre uppercase">{{ wagon.periode === 'futur' ? t('Imaginé', 'Imagined') : t('Réel', 'Real') }}</span>
          </RouterLink>
        </li>
      </ol>
    </section>
  </main>
</template>
