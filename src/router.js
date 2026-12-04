import { watch } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { t, langue } from './voyage.js'
import GarePage from './pages/GarePage.vue'

const routes = [
  { path: '/', component: GarePage, meta: { title: 'La Gare', titleEn: 'The Station' } },
  // Chargée seulement quand on monte à bord : le code 3D est lourd
  // cle : d'un wagon à l'autre, la page n'est pas recréée (voir App.vue)
  { path: '/wagon/:id', component: () => import('./pages/WagonPage.vue'), meta: { title: 'Wagon', titleEn: 'Wagon', cle: 'wagon' } },
  // Le README du dépôt, mis en page (cle : un clic dans le sommaire ne recrée pas la page)
  { path: '/readme', component: () => import('./pages/ReadmePage.vue'), meta: { title: 'README', titleEn: 'README', cle: 'readme' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes })

// Titre de l'onglet, dans la langue du moment (la page d'un wagon y met ses dates : voir WagonPage)
const titreOnglet = (meta) => `${t(meta.title, meta.titleEn)} · ${t('Musée-Train 2046', 'Museum Train 2046')}`

router.afterEach((to) => {
  document.title = titreOnglet(to.meta)
})
watch(langue, () => {
  const meta = router.currentRoute.value.meta
  if (!meta.cle) document.title = titreOnglet(meta)
})

export default router
