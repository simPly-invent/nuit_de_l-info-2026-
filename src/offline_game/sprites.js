// ------------------------------------------------------------------
// sprites.js : les sprites du jeu hors ligne, dessinés pixel par pixel.
//
// Aucun fichier à télécharger : chaque sprite est une grille de caractères
// (un caractère = un pixel, voir PALETTE). Au premier besoin, construireAtlas()
// peint toutes les grilles dans UNE seule planche (l'atlas) et note où se trouve
// chaque sprite. Le jeu dessine ensuite des morceaux de cette planche : c'est le
// même principe qu'une planche de sprites découpée, sans réseau.
//
// Plus tard, une planche venue de la base (bucket Supabase « jeu ») peut remplacer
// tout ou partie de ces sprites : voir appliquerPlanche() et assets.js.
// ------------------------------------------------------------------

export const PALETTE = {
  k: '#1b1b18', // contour (noir du site)
  r: '#b8432a', // rouge du site
  R: '#e0603f', // rouge clair
  a: '#f2b33d', // ambre du site
  A: '#ffd97a', // ambre clair
  c: '#efe6d3', // crème du site
  g: '#8a958f', // gris acier
  G: '#4a5650', // gris foncé
  v: '#1e4a38', // vert du site
  V: '#3f9a6f', // vert clair
  w: '#ffffff', // blanc des yeux
  p: '#151a17', // pupilles
  s: '#5ad1ff', // bleu wifi
  S: '#2a7fd4', // bleu foncé
  m: '#c77dff', // violet
  o: '#ff9f43', // orange
}

// --- La locomotive (le joueur), tournée vers la droite. Deux images : bielles en avant / en arrière ---
const LOCO_1 = [
  '................',
  '..........kkkk..',
  '.kkkkkk...kAAk..',
  '.krrrrk....kk...',
  '.kcckrk....kk...',
  '.kcckrkkkkkkkkk.',
  '.krrrrkaaaaaaaak.',
  '.krrrrkrrrrrrrrka',
  '.krrrrkrrrrrrrrkA',
  '.kkkkkkkkkkkkkkka',
  '..kkkk..kkkk.kk..',
  '.kggggkkgggGkkGk.',
  '.kgkkgkkgkkgkGk..',
  '.kggggkkggggk.k..',
  '..kkkk..kkkk.....',
  '................',
]
const LOCO_2 = [
  '................',
  '..........kkkk..',
  '.kkkkkk...kAAk..',
  '.krrrrk....kk...',
  '.kcckrk....kk...',
  '.kcckrkkkkkkkkk.',
  '.krrrrkaaaaaaaak.',
  '.krrrrkrrrrrrrrka',
  '.krrrrkrrrrrrrrkA',
  '.kkkkkkkkkkkkkkka',
  '..kkkk..kkkk.kk..',
  '.kgGggkkgGggkkGk.',
  '.kgkkgkkgkkgk.Gk.',
  '.kggggkkggggk..k.',
  '..kkkk..kkkk.....',
  '................',
]

// --- Les bugs HTTP (les poursuivants) : des insectes-fenêtres d'erreur.
// b = couleur du bug, B = son ombre, e/p = yeux (posés à part, ils suivent la direction)
const BUG_1 = [
  '................',
  '...k........k...',
  '....k......k....',
  '....kkkkkkkk....',
  '...kBBBBBBBBk...',
  '..kbbbbbbbbbbk..',
  '.kbbbbbbbbbbbbk.',
  '.kbbbbbbbbbbbbk.',
  'kkbbbbbBBbbbbbkk',
  '.kbkbbbBBbbbkbk.',
  'kkbbbbbBBbbbbbkk',
  '.kBbbbbBBbbbbBk.',
  '..kBBBBBBBBBBk..',
  '.k.kkkk..kkkk.k.',
  'k..k........k..k',
  '................',
]
const BUG_2 = [
  '................',
  '..k..........k..',
  '...k........k...',
  '....kkkkkkkk....',
  '...kBBBBBBBBk...',
  '..kbbbbbbbbbbk..',
  '.kbbbbbbbbbbbbk.',
  '.kbbbbbbbbbbbbk.',
  'kkbbbbbBBbbbbbkk',
  '.kbkbbbBBbbbkbk.',
  'kkbbbbbBBbbbbbkk',
  '.kBbbbbBBbbbbBk.',
  '..kBBBBBBBBBBk..',
  '..kkkkk..kkkkk..',
  '.k..k......k..k.',
  '................',
]
// Les yeux, 7x2, dessinés par-dessus le corps (et seuls quand le bug est « capturé »)
const YEUX = ['kwwkwwk', 'kwwkwwk']

// Bug patché (après un Wi-Fi) : pansement en croix et bouche ondulée
const PATCH_1 = [
  '................',
  '...k........k...',
  '....k......k....',
  '....kkkkkkkk....',
  '...kSSSSSSSSk...',
  '..kssssssssssk..',
  '.kssccsssssccsk.',
  '.kssccsssssccsk.',
  'kksssssSSssssskk',
  '.kscsscsscsscsk.',
  'kkscsscsscsscskk',
  '.kSssssSSssssSk.',
  '..kSSSSSSSSSSk..',
  '.k.kkkk..kkkk.k.',
  'k..k........k..k',
  '................',
]

// --- Les billets à composter (petits points) et le Wi-Fi (la super-pastille) ---
const BILLET = ['cccc', 'caac', 'cccc']
const WIFI_1 = [
  '..ssssss..',
  '.s......s.',
  's..ssss..s',
  '..s....s..',
  '....ss....',
  '....ss....',
]
const WIFI_2 = [
  '..........',
  '..........',
  '...ssss...',
  '..s....s..',
  '....ss....',
  '....ss....',
]

// --- Les objets du musée (bonus) : un par époque, comme les wagons ---
const BONUS = {
  telephone: [
    '...kkkkkk...',
    '..kGGGGGGk..',
    '..kGsssSGk..',
    '..kGsssSGk..',
    '..kGsssSGk..',
    '..kGsSSSGk..',
    '..kGSSSSGk..',
    '..kGSSSSGk..',
    '..kGGkkGGk..',
    '..kGGGGGGk..',
    '...kkkkkk...',
    '............',
  ],
  fusee: [
    '.....kk.....',
    '....kcck....',
    '....kcck....',
    '...kccsck...',
    '...kcsSck...',
    '...kccccck..',
    '...kcrrcck..',
    '..krkcckrk..',
    '..krkcckrk..',
    '..kk.aa.kk..',
    '.....AA.....',
    '......a.....',
  ],
  ampoule: [
    '....kkkk....',
    '...kAAAAk...',
    '..kAAwAAAk..',
    '..kAwAAAAk..',
    '..kAAAAAAk..',
    '..kAAAAAAk..',
    '...kAAAAk...',
    '....kaak....',
    '....kggk....',
    '....kGGk....',
    '....kggk....',
    '.....kk.....',
  ],
  adn: [
    '..kk....kk..',
    '..kmk..kVk..',
    '...kmkkVk...',
    '....kmVk....',
    '....kVmk....',
    '...kVkkmk...',
    '..kVk..kmk..',
    '..kVk..kmk..',
    '...kVkkmk...',
    '....kmVk....',
    '....kVmk....',
    '...kk..kk...',
  ],
  panneau: [
    '............',
    '.kkkkkkkkkk.',
    '.kSsSsSsSsk.',
    '.ksSsSsSsSk.',
    '.kSsSsSsSsk.',
    '.ksSsSsSsSk.',
    '.kkkkkkkkkk.',
    '.....kk.....',
    '.....kk.....',
    '....kggk....',
    '...kkkkkk...',
    '............',
  ],
  robot: [
    '.....kk.....',
    '.....ka.....',
    '..kkkkkkkk..',
    '..kggggggk..',
    '..kgsggsgk..',
    '..kggggggk..',
    '..kgGGGGgk..',
    '..kkkkkkkk..',
    '.kgkggggkgk.',
    '.kk.kggk.kk.',
    '....k..k....',
    '...kk..kk...',
  ],
}

// Petite icône de vie (une mini-locomotive, 9x7)
const VIE = [
  '......kk.',
  'kkkk..kk.',
  'kcrkkkkkk',
  'krrkrrrrk',
  'kkkkkkkkk',
  '.kgk.kgk.',
  '..k...k..',
]

// Bouffée de vapeur, trois tailles
const VAPEUR = [
  ['.cc.', 'cccc', 'cccc', '.cc.'],
  ['..cc..', '.cccc.', 'cccccc', 'cccccc', '.cccc.', '..cc..'],
  ['.c..c.', 'c....c', '......', '......', 'c....c', '.c..c.'],
]

// --- Les couleurs de chaque bug (b = corps, B = ombre) ---
export const BUGS = [
  { code: '500', nom: 'Erreur interne', nom_en: 'Internal error', b: '#e0603f', B: '#b8432a' }, // fonce droit sur toi
  { code: '503', nom: 'Indisponible', nom_en: 'Unavailable', b: '#ff9f43', B: '#c46a18' }, // te coupe la route
  { code: '408', nom: 'Délai dépassé', nom_en: 'Timeout', b: '#5ad1ff', B: '#2a7fd4' }, // prend le 500 à revers
  { code: '404', nom: 'Introuvable', nom_en: 'Not found', b: '#c77dff', B: '#7d3fb5' }, // se perd quand il approche
]

// Toutes les grilles à mettre dans l'atlas : nom → { grille, couleurs propres éventuelles }
export function listeSprites() {
  const liste = {
    'loco-1': { grille: LOCO_1 },
    'loco-2': { grille: LOCO_2 },
    billet: { grille: BILLET },
    'wifi-1': { grille: WIFI_1 },
    'wifi-2': { grille: WIFI_2 },
    yeux: { grille: YEUX },
    'patch-1': { grille: PATCH_1 },
    'patch-2': { grille: PATCH_1.map((l) => l.replace(/s/g, 'c').replace(/S/g, 'g')) }, // clignote quand le patch s'use
    vie: { grille: VIE },
  }
  BUGS.forEach((bug, i) => {
    const couleurs = { b: bug.b, B: bug.B }
    liste[`bug${i}-1`] = { grille: BUG_1, couleurs }
    liste[`bug${i}-2`] = { grille: BUG_2, couleurs }
  })
  for (const [nom, grille] of Object.entries(BONUS)) liste[`bonus-${nom}`] = { grille }
  VAPEUR.forEach((grille, i) => (liste[`vapeur-${i}`] = { grille }))
  return liste
}

export const NOMS_BONUS = Object.keys(BONUS)

// --- L'atlas : une planche + la position de chaque sprite dedans ---
let atlas = null

/** { image: canvas, cadres: { nom: { x, y, w, h } } }. Construit une seule fois (quelques millisecondes). */
export function construireAtlas() {
  if (atlas) return atlas
  const sprites = listeSprites()
  const LARGEUR = 128
  const cadres = {}
  // Rangement simple en lignes (étagères)
  let x = 0
  let y = 0
  let hauteurLigne = 0
  for (const [nom, { grille }] of Object.entries(sprites)) {
    const w = Math.max(...grille.map((l) => l.length))
    const h = grille.length
    if (x + w > LARGEUR) {
      x = 0
      y += hauteurLigne + 1
      hauteurLigne = 0
    }
    cadres[nom] = { x, y, w, h }
    x += w + 1 // 1 pixel vide entre deux sprites : pas de bavure au découpage
    hauteurLigne = Math.max(hauteurLigne, h)
  }
  const image = document.createElement('canvas')
  image.width = LARGEUR
  image.height = y + hauteurLigne
  const ctx = image.getContext('2d', { willReadFrequently: true }) // relu pixel par pixel quand la loco explose
  for (const [nom, { grille, couleurs }] of Object.entries(sprites)) {
    const { x: ox, y: oy } = cadres[nom]
    grille.forEach((ligne, j) => {
      for (let i = 0; i < ligne.length; i++) {
        const couleur = (couleurs && couleurs[ligne[i]]) || PALETTE[ligne[i]]
        if (!couleur) continue // '.' et inconnus = transparent
        ctx.fillStyle = couleur
        ctx.fillRect(ox + i, oy + j, 1, 1)
      }
    })
  }
  atlas = { image, cadres }
  return atlas
}

/**
 * Remplace des sprites par ceux d'une planche venue de la base.
 * planche : une image (ImageBitmap ou <img>), decoupage : { nom: { x, y, w, h } } (même noms que ci-dessus).
 * Chaque sprite découpé est recopié dans l'atlas : les sprites absents de la planche gardent leur dessin d'origine.
 */
export function appliquerPlanche(planche, decoupage) {
  const base = construireAtlas()
  const extra = Object.entries(decoupage).filter(([nom]) => base.cadres[nom])
  if (!extra.length) return base
  const hauteurAjoutee = extra.reduce((total, [, c]) => total + c.h + 1, 0)
  const largeur = Math.max(base.image.width, ...extra.map(([, c]) => c.w))
  const image = document.createElement('canvas')
  image.width = largeur
  image.height = base.image.height + 1 + hauteurAjoutee
  const ctx = image.getContext('2d')
  ctx.drawImage(base.image, 0, 0)
  let y = base.image.height + 1
  const cadres = { ...base.cadres }
  for (const [nom, c] of extra) {
    ctx.drawImage(planche, c.x, c.y, c.w, c.h, 0, y, c.w, c.h)
    cadres[nom] = { x: 0, y, w: c.w, h: c.h }
    y += c.h + 1
  }
  atlas = { image, cadres }
  return atlas
}
