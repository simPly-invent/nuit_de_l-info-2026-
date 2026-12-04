// ------------------------------------------------------------------
// labyrinthe.js : le plan du réseau (le labyrinthe) et les outils pour le lire.
//
//  #  mur              .  billet à composter      o  Wi-Fi (rend les bugs inoffensifs)
//  -  porte du serveur H  intérieur du serveur    P  départ de la locomotive
//  espace : voie libre sans billet. La ligne 7 est ouverte aux deux bouts (tunnel).
//
// Le plan est symétrique, sans cul-de-sac, et toutes les voies se rejoignent
// (vérifié au chargement en mode dev, voir verifierPlan()).
// ------------------------------------------------------------------

export const PLAN = [
  '#####################',
  '#.........#.........#',
  '#.##.####.#.####.##.#',
  '#o##.#.........#.##o#',
  '#....#.###.###.#....#',
  '####.#...#.#...#.####',
  '####.###.#.#.###.####',
  '    .............    ',
  '####.#.###-###.#.####',
  '####.#.#HHHHH#.#.####',
  '#....#.#HHHHH#.#....#',
  '#.##...#######...##.#',
  '#..#.#....P....#.#..#',
  '##.#.#.#######.#.#.##',
  '#....#....#....#....#',
  '#.######..#..######.#',
  '#...................#',
  '#.###.###.#.###.###.#',
  '#o###.#...#...#.###o#',
  '#.....#.#####.#.....#',
  '#.###.....#.....###.#',
  '#.........#.........#',
  '#####################',
]

export const LARGEUR = PLAN[0].length // 21 cases
export const HAUTEUR = PLAN.length // 23 cases

// Repères du serveur (la « maison » des bugs)
export const PORTE = { x: 10, y: 8 }
export const SORTIE = { x: 10, y: 7 } // case juste au-dessus de la porte
export const MAISON_Y = 9.5 // les bugs attendent entre les lignes 9 et 10

export const DEPART = (() => {
  for (let y = 0; y < HAUTEUR; y++) {
    const x = PLAN[y].indexOf('P')
    if (x >= 0) return { x, y }
  }
  return { x: 10, y: 12 }
})()

export const HAUT = { x: 0, y: -1 }
export const BAS = { x: 0, y: 1 }
export const GAUCHE = { x: -1, y: 0 }
export const DROITE = { x: 1, y: 0 }
export const AUCUNE = { x: 0, y: 0 }
// Ordre de préférence en cas d'égalité (haut, gauche, bas, droite)
export const DIRECTIONS = [HAUT, GAUCHE, BAS, DROITE]

export function opposee(d) {
  return DIRECTIONS.find((o) => o.x === -d.x && o.y === -d.y) || AUCUNE
}

/** Le caractère du plan en (x, y). Hors du plan à gauche/droite : on reboucle (tunnel). */
export function caseEn(x, y) {
  if (y < 0 || y >= HAUTEUR) return '#'
  const xx = ((x % LARGEUR) + LARGEUR) % LARGEUR
  return PLAN[y][xx]
}

export function estMur(x, y) {
  return caseEn(x, y) === '#'
}

/** Une case où l'on peut rouler. passePorte : vrai pour les bugs qui entrent ou sortent du serveur. */
export function estLibre(x, y, passePorte = false) {
  const c = caseEn(x, y)
  if (c === '#') return false
  if (c === '-' || c === 'H') return passePorte
  return true
}

/** Grille des billets : 0 = rien, 1 = billet, 2 = Wi-Fi. Renvoie aussi le nombre total. */
export function nouveauxBillets() {
  const grille = new Uint8Array(LARGEUR * HAUTEUR)
  let total = 0
  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      const c = PLAN[y][x]
      if (c === '.' || c === 'o') {
        grille[y * LARGEUR + x] = c === 'o' ? 2 : 1
        total++
      }
    }
  }
  return { grille, total }
}

/** Vérifie le plan (dev) : longueurs, symétrie, pas de cul-de-sac, tout accessible. Renvoie la liste des problèmes. */
export function verifierPlan() {
  const problemes = []
  PLAN.forEach((ligne, y) => {
    if (ligne.length !== LARGEUR) problemes.push(`ligne ${y} : longueur ${ligne.length}`)
    const neutre = ligne.replace('P', '.').replace('-', '.')
    if (neutre !== [...neutre].reverse().join('')) problemes.push(`ligne ${y} : pas symétrique`)
  })
  const vus = new Set([`${DEPART.x},${DEPART.y}`])
  const file = [DEPART]
  while (file.length) {
    const { x, y } = file.shift()
    for (const d of DIRECTIONS) {
      const nx = (x + d.x + LARGEUR) % LARGEUR
      const ny = y + d.y
      if (estLibre(nx, ny) && !vus.has(`${nx},${ny}`)) {
        vus.add(`${nx},${ny}`)
        file.push({ x: nx, y: ny })
      }
    }
  }
  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      if (!estLibre(x, y)) continue
      if (!vus.has(`${x},${y}`)) problemes.push(`case ${x},${y} inaccessible`)
      const voisins = DIRECTIONS.filter((d) => estLibre(x + d.x, y + d.y)).length
      if (voisins < 2) problemes.push(`case ${x},${y} : cul-de-sac`)
    }
  }
  return problemes
}
