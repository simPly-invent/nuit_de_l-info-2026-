import { createRouter, createWebHistory } from 'vue-router'
import GarePage from './pages/GarePage.vue'

const routes = [
  { path: '/', component: GarePage, meta: { title: 'La Gare' } },
  // Chargée seulement quand on monte à bord : le code 3D est lourd
  // cle : d'un wagon à l'autre, la page n'est pas recréée (voir App.vue)
  { path: '/wagon/:id', component: () => import('./pages/WagonPage.vue'), meta: { title: 'Wagon', cle: 'wagon' } },
  { path: '/connexion', component: () => import('./pages/ConnexionPage.vue'), meta: { title: 'Connexion' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes })

router.afterEach((to) => {
  document.title = `${to.meta.title} · Musée-Train 2046`
})

export default router
