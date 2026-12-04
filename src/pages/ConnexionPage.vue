<script setup>
import { ref, reactive, onMounted } from 'vue'
import { getFormulaire, envoyerFormulaire, getUtilisateur, seDeconnecter } from '../api.js'
import AppLogo from '../components/AppLogo.vue'

// Page de connexion : le formulaire (titre, champs, bouton, liens) est décrit par l'API du back.
const formulaire = ref(null) // { title, submit, fields, links }
const valeurs = reactive({}) // ce que tape le visiteur, champ par champ
const utilisateur = ref(null) // { id, email, profile } une fois connecté
const chargement = ref(true)
const envoi = ref(false)
const erreur = ref('') // le serveur ne répond pas
const refus = ref('') // message de l'API (mauvais mot de passe, email déjà pris…)

async function charger(chemin) {
  chargement.value = true
  erreur.value = ''
  refus.value = ''
  try {
    utilisateur.value = await getUtilisateur()
    if (!utilisateur.value) {
      formulaire.value = await getFormulaire(chemin)
      for (const cle of Object.keys(valeurs)) delete valeurs[cle]
      for (const champ of formulaire.value.fields) valeurs[champ.name] = ''
      document.title = `${formulaire.value.title} · Musée-Train 2046`
    }
  } catch (e) {
    erreur.value = e.message
  }
  chargement.value = false
}

async function envoyer() {
  envoi.value = true
  refus.value = ''
  try {
    utilisateur.value = await envoyerFormulaire(formulaire.value.submit.action, { ...valeurs })
  } catch (e) {
    refus.value = e.message
  }
  envoi.value = false
}

async function deconnecter() {
  try {
    await seDeconnecter()
    await charger()
  } catch (e) {
    erreur.value = e.message
  }
}

onMounted(() => charger())
</script>

<template>
  <main class="mx-auto max-w-md px-5 py-14 sm:py-20">
    <RouterLink to="/" class="font-mono text-sm uppercase underline underline-offset-4">← Retour en gare</RouterLink>
    <p class="mt-6"><AppLogo class="block text-4xl leading-none" /></p>

    <!-- Même allure que le billet d'exposition -->
    <section class="mt-6 border-2 border-noir bg-billet p-6 [border-left-style:dashed] sm:p-8" aria-labelledby="titre-connexion">
      <p v-if="chargement" role="status" class="font-mono text-sm">Chargement…</p>

      <div v-else-if="erreur" role="alert">
        <h1 id="titre-connexion" class="font-titre text-4xl font-extrabold uppercase">Connexion</h1>
        <p class="mt-4 border-l-4 border-rouge pl-3">{{ erreur }}</p>
        <button type="button" class="mt-4 border-2 border-noir px-4 py-2 font-mono text-sm uppercase hover:bg-noir hover:text-billet" @click="charger()">
          Réessayer
        </button>
      </div>

      <div v-else-if="utilisateur">
        <h1 id="titre-connexion" class="font-titre text-4xl font-extrabold uppercase">Connecté</h1>
        <p class="mt-4">
          Bon voyage, <strong>{{ utilisateur.profile?.username || utilisateur.email }}</strong> !
        </p>
        <p class="mt-1 font-mono text-sm">{{ utilisateur.email }}</p>
        <div class="mt-6 flex flex-wrap gap-3">
          <RouterLink to="/" class="border-2 border-noir bg-vert px-4 py-2 font-mono text-sm text-creme uppercase hover:bg-noir">
            Monter à bord
          </RouterLink>
          <button type="button" class="border-2 border-noir px-4 py-2 font-mono text-sm uppercase hover:bg-noir hover:text-billet" @click="deconnecter">
            Se déconnecter
          </button>
        </div>
      </div>

      <form v-else @submit.prevent="envoyer">
        <h1 id="titre-connexion" class="font-titre text-4xl font-extrabold uppercase">{{ formulaire.title }}</h1>

        <div v-for="champ in formulaire.fields" :key="champ.name" class="mt-5">
          <label :for="`champ-${champ.name}`" class="block font-mono text-xs tracking-widest uppercase">{{ champ.label }}</label>
          <input
            :id="`champ-${champ.name}`"
            v-model="valeurs[champ.name]"
            :name="champ.name"
            :type="champ.type"
            :required="champ.required"
            :autocomplete="champ.autocomplete"
            :minlength="champ.minLength"
            :maxlength="champ.maxLength"
            :pattern="champ.pattern"
            :aria-describedby="champ.hint ? `aide-${champ.name}` : undefined"
            class="mt-1 w-full border-2 border-noir bg-creme px-3 py-2"
          />
          <p v-if="champ.hint" :id="`aide-${champ.name}`" class="mt-1 text-sm">{{ champ.hint }}</p>
        </div>

        <p v-if="refus" role="alert" class="mt-5 border-l-4 border-rouge pl-3">{{ refus }}</p>

        <button
          type="submit"
          :disabled="envoi"
          class="mt-6 w-full border-2 border-noir bg-vert px-6 py-3 font-mono text-lg font-bold text-creme uppercase hover:bg-noir disabled:opacity-70"
        >
          {{ envoi ? 'Envoi…' : formulaire.submit.label }}
        </button>

        <!-- Liens donnés par l'API, ex. « Pas encore de compte ? Inscription » -->
        <p v-for="lien in formulaire.links" :key="lien.form" class="mt-4 text-center">
          <button type="button" class="underline underline-offset-4" @click="charger(lien.form)">{{ lien.label }}</button>
        </p>
      </form>
    </section>
  </main>
</template>
