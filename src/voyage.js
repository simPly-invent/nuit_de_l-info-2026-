// État du voyage partagé par tout le site : thème (clair / sombre), langue, et pénombre du tunnel.
// Le tunnel (DecorFenetres.vue) fait basculer le thème en y entrant et en sortant,
// et la langue au passage de la frontière, à mi-tunnel.

import { ref, watch } from 'vue'

export const langue = ref('fr') // 'fr' ou 'en'
export const sombre = ref(false) // thème sombre (dans le tunnel)

// Lu à chaque image par l'éclairage du wagon : 0 = plein jour, 1 = tout le wagon est dans le tunnel.
// Pas réactif exprès : il change 60 fois par seconde, Vue n'a pas à le suivre.
export const trajet = { nuit: 0 }

/** Dès 2027, le tunnel est un tunnel de verre sous la mer (DecorFenetres.vue), avec des turbulences à l'entrée */
export function estSousMarin(wagon) {
  return wagon.debut >= 2027
}

/** Le texte dans la langue du moment : t('Bonjour', 'Hello') */
export function t(fr, en) {
  return langue.value === 'en' ? en : fr
}

/** Un texte de la base dans la langue du moment : traduit(objet.nom, objet.nom_en). Sans anglais, le français. */
export function traduit(fr, en) {
  return langue.value === 'en' && en ? en : fr
}

watch(langue, (l) => (document.documentElement.lang = l))

let finBascule
watch(sombre, (s) => {
  const html = document.documentElement
  html.classList.add('bascule') // couleurs en fondu pendant le changement de thème (voir style.css)
  html.classList.toggle('dark', s)
  clearTimeout(finBascule)
  finBascule = setTimeout(() => html.classList.remove('bascule'), 1200)
})
