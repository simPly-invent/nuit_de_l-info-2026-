<script setup>
// Le README du dépôt, affiché comme une page du site (lu au moment du build : pas de requête réseau)
import readme from '../../README.md?raw'
import { markdownEnHtml } from '../markdown.js'
import { t } from '../voyage.js'

const { html, sommaire } = markdownEnHtml(readme)

// Défilement vers une section sans toucher à l'adresse (la page n'est pas recréée, voir App.vue)
function allerA(id) {
  const cible = document.getElementById(id)
  if (!cible) return
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  cible.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth' })
  cible.focus({ preventScroll: true })
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-5 py-10 sm:py-14 lg:grid lg:grid-cols-[15rem_1fr] lg:gap-12">
    <nav :aria-label="t('Sommaire', 'Contents')" class="mb-10 lg:sticky lg:top-8 lg:mb-0 lg:self-start">
      <RouterLink
        to="/"
        class="inline-block border-2 border-accent px-4 py-2 font-mono text-sm font-bold text-accent uppercase hover:bg-accent hover:text-fond"
      >
        ← {{ t('Retour en gare', 'Back to the station') }}
      </RouterLink>

      <h2 class="mt-8 font-mono text-sm tracking-widest text-rouge uppercase">{{ t('Sommaire', 'Contents') }}</h2>
      <ol class="mt-3 space-y-1 border-l-2 border-accent">
        <li v-for="section in sommaire" :key="section.id">
          <a
            :href="`#${section.id}`"
            class="block py-1 pl-3 text-sm hover:bg-papier hover:text-accent"
            @click.prevent="allerA(section.id)"
          >
            {{ section.texte }}
          </a>
        </li>
      </ol>
    </nav>

    <!-- Contenu du README du dépôt, échappé par markdownEnHtml -->
    <article class="readme min-w-0" v-html="html" />
  </div>
</template>

<style scoped>
.readme :deep(h1) {
  font-family: var(--font-titre);
  font-size: clamp(2.5rem, 7vw, 4.5rem);
  font-weight: 800;
  line-height: 1;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.readme :deep(h2) {
  margin-top: 3.5rem;
  padding-bottom: 0.4rem;
  border-bottom: 2px solid var(--color-rouge);
  font-family: var(--font-titre);
  font-size: 2rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
.readme :deep(h3) {
  margin-top: 2rem;
  font-family: var(--font-mono);
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-accent);
  text-transform: uppercase;
}
.readme :deep(h2),
.readme :deep(h3) {
  scroll-margin-top: 1.5rem;
}
.readme :deep(:is(h2, h3):focus) {
  outline: none;
}
.readme :deep(p),
.readme :deep(ul),
.readme :deep(ol),
.readme :deep(pre),
.readme :deep(.tableau) {
  margin-top: 1rem;
  line-height: 1.65;
}
.readme :deep(ul) {
  padding-left: 1.4rem;
  list-style: square;
}
.readme :deep(ol) {
  padding-left: 1.6rem;
  list-style: decimal;
}
.readme :deep(li) {
  margin-top: 0.35rem;
}
.readme :deep(li > :is(ul, ol)) {
  margin-top: 0.35rem;
}
.readme :deep(li::marker) {
  color: var(--color-rouge);
}
.readme :deep(a) {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.readme :deep(a:hover) {
  text-decoration-thickness: 2px;
}
.readme :deep(strong) {
  font-weight: 700;
}
.readme :deep(code) {
  padding: 0.1rem 0.3rem;
  background: var(--color-papier);
  font-family: var(--font-mono);
  font-size: 0.85em;
}
.readme :deep(pre) {
  overflow-x: auto;
  padding: 1rem 1.2rem;
  background: var(--color-tableau);
  color: var(--color-creme);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  line-height: 1.45;
}
.readme :deep(pre code) {
  padding: 0;
  background: none;
  font-size: inherit;
}
.readme :deep(.tableau) {
  overflow-x: auto;
}
.readme :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
}
.readme :deep(th) {
  background: var(--color-tableau);
  color: var(--color-ambre);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  text-align: left;
  text-transform: uppercase;
}
.readme :deep(th),
.readme :deep(td) {
  padding: 0.55rem 0.75rem;
  border: 1px solid color-mix(in srgb, var(--color-encre) 20%, transparent);
  vertical-align: top;
}
.readme :deep(tbody tr:nth-child(even)) {
  background: var(--color-papier);
}
</style>
