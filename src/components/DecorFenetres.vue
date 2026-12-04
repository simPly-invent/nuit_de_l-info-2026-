<script setup>
import { onBeforeUnmount, onUnmounted, watch } from 'vue'
import { useLoop, useTres } from '@tresjs/core'
import {
  CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, Plane, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three'
import { trajet, langue } from '../voyage.js'

// Paysage qui défile derrière les fenêtres, des deux côtés du wagon (à placer dans <TresCanvas>).
// Parallaxe : plusieurs calques à des distances différentes. Plus un calque est loin, plus il défile lentement.
// Dehors (nature) pendant DUREE secondes, puis un tunnel pendant DUREE secondes, et ainsi de suite.
// Le tunnel est un vrai objet de V × DUREE mètres qui arrive de l'avant et file vers l'arrière :
// on voit sa façade (montagne et portail) approcher, la paroi passer, puis la sortie s'éloigner.
// sousMarin : le tunnel est en verre, sous l'eau.
const props = defineProps({
  sousMarin: { type: Boolean, default: false },
})
// tunnel : true en entrant (la moitié du wagon est dedans), false en sortant · frontiere : à mi-tunnel
const emit = defineEmits(['tunnel', 'frontiere'])

const DUREE = 10 // secondes dehors, puis secondes dans le tunnel
const V = 25 // vitesse du train (m/s)
const LONGUEUR = 240 // longueur des calques du paysage (m) : assez pour ne jamais voir leur bout, même en biais
const LT = V * DUREE // longueur du tunnel (m) : on y reste DUREE secondes
const PAROI = 3.2 // distance de la paroi du tunnel à l'axe du wagon (les parois du wagon sont à 2,5 m)
const DEMI_WAGON = 10

// --- Outils de dessin ---

// Hasard reproductible : le même décor à chaque visite
function hasard(graine) {
  return () => {
    graine = (graine + 0x6d2b79f5) | 0
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Ligne de crête qui se raccorde d'un bout à l'autre du motif (fréquences entières)
function crete(alea, base, amplitude, harmoniques = 5) {
  const ondes = Array.from({ length: harmoniques }, (_, k) => ({
    f: k + 1,
    a: (amplitude * (0.4 + alea())) / (k + 1),
    p: alea() * Math.PI * 2,
  }))
  return (x, motif) => base + ondes.reduce((s, o) => s + o.a * Math.sin((2 * Math.PI * o.f * x) / motif + o.p), 0)
}

/**
 * Un calque = une image (canvas) répétée sur un grand plan vertical.
 * Le motif fait `motif` mètres de large et couvre la hauteur `bas`…`haut` (m, 0 = sol du wagon).
 * `dessin(p)` dessine en mètres grâce à p.X() et p.Y(). Il est appelé 3 fois, décalé d'un motif
 * à gauche et à droite, pour que ce qui dépasse d'un bord réapparaisse de l'autre côté.
 */
function creerTexture({ motif, bas, haut, largeur = 2048, hauteur = 512, graine, dessin }, longueur = LONGUEUR) {
  const canvas = document.createElement('canvas')
  canvas.width = largeur
  canvas.height = hauteur
  const ctx = canvas.getContext('2d')
  const sx = largeur / motif
  const sy = hauteur / (haut - bas)
  for (const decalage of [-largeur, 0, largeur]) {
    ctx.save()
    ctx.translate(decalage, 0)
    dessin({
      ctx, motif, largeur, hauteur, sx, sy,
      alea: hasard(graine),
      X: (m) => m * sx,
      Y: (m) => (haut - m) * sy,
    })
    ctx.restore()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.repeat.x = longueur / motif
  texture.anisotropy = 4
  return texture
}

function degrade(p, arrets) {
  const g = p.ctx.createLinearGradient(0, p.Y(arrets[0][0]), 0, p.Y(arrets.at(-1)[0]))
  const h0 = arrets[0][0]
  const h1 = arrets.at(-1)[0]
  for (const [m, couleur] of arrets) g.addColorStop((m - h0) / (h1 - h0), couleur)
  p.ctx.fillStyle = g
  p.ctx.fillRect(0, 0, p.largeur, p.hauteur)
}

// Remplit sous une crête, jusqu'en bas de l'image
function relief(p, hauteurEn, couleur) {
  const { ctx } = p
  ctx.fillStyle = couleur
  ctx.beginPath()
  ctx.moveTo(0, p.hauteur)
  for (let i = 0; i <= 256; i++) {
    const x = (i / 256) * p.motif
    ctx.lineTo(p.X(x), p.Y(hauteurEn(x, p.motif)))
  }
  ctx.lineTo(p.largeur, p.hauteur)
  ctx.fill()
}

function ellipse(p, x, y, rx, ry, couleur) {
  p.ctx.fillStyle = couleur
  p.ctx.beginPath()
  p.ctx.ellipse(p.X(x), p.Y(y), rx * p.sx, ry * p.sy, 0, 0, Math.PI * 2)
  p.ctx.fill()
}

function rect(p, x, y, l, h, couleur) {
  p.ctx.fillStyle = couleur
  p.ctx.fillRect(p.X(x), p.Y(y + h), l * p.sx, h * p.sy)
}

function choisir(alea, liste) {
  return liste[Math.floor(alea() * liste.length)]
}

// --- Les calques ---
// distance : depuis l'axe du wagon (les parois sont à 2,5 m) · vitesse : m/s de défilement

// Petits outils de dessin en plus, pour donner du volume

// Remplit sous une crête avec un dégradé vertical (haut → bas)
function reliefDegrade(p, hauteurEn, haut, bas, couleurs) {
  const g = p.ctx.createLinearGradient(0, p.Y(haut), 0, p.Y(bas))
  couleurs.forEach((c, i) => g.addColorStop(i / (couleurs.length - 1), c))
  relief(p, hauteurEn, g)
}

// Arbre feuillu : boules de feuillage sombres, puis éclairées en haut à gauche (le soleil)
function feuillu(p, x, sol, h, teintes) {
  const [ombre, milieu, lumiere] = teintes
  rect(p, x - h * 0.03, sol, h * 0.06, h * 0.5, '#4a3626')
  rect(p, x - h * 0.03, sol, h * 0.02, h * 0.5, '#6b4f36')
  const boules = Array.from({ length: 6 }, () => [x + (p.alea() - 0.5) * h * 0.45, sol + h * (0.55 + p.alea() * 0.3), h * (0.16 + p.alea() * 0.08)])
  for (const [bx, by, r] of boules) ellipse(p, bx + r * 0.15, by - r * 0.15, r, r, ombre)
  for (const [bx, by, r] of boules) ellipse(p, bx, by, r * 0.85, r * 0.85, milieu)
  for (const [bx, by, r] of boules) ellipse(p, bx - r * 0.3, by + r * 0.3, r * 0.4, r * 0.4, lumiere)
}

// Sapin : trois étages, ombré à droite
function sapin(p, x, sol, h) {
  rect(p, x - h * 0.025, sol, h * 0.05, h * 0.25, '#4a3626')
  for (let k = 0; k < 3; k++) {
    const base = sol + h * (0.15 + k * 0.25)
    const l = h * (0.32 - k * 0.07)
    const sommet = base + h * 0.42
    for (const [moitie, couleur] of [[-1, '#2f6a3a'], [1, '#22502c']]) {
      p.ctx.fillStyle = couleur
      p.ctx.beginPath()
      p.ctx.moveTo(p.X(x), p.Y(base - h * 0.03))
      p.ctx.lineTo(p.X(x + moitie * l), p.Y(base))
      p.ctx.lineTo(p.X(x), p.Y(sommet))
      p.ctx.fill()
    }
  }
}

// Nuage moelleux : ombre grise dessous, puis blanc, puis reflets
function nuage(p, x, y, taille) {
  const bulles = Array.from({ length: 7 }, (_, k) => [x + (k - 3) * taille * 0.45 + (p.alea() - 0.5) * taille * 0.3, y + Math.sin((k / 6) * Math.PI) * taille * 0.35 * p.alea(), taille * (0.45 + p.alea() * 0.35)])
  for (const [bx, by, r] of bulles) ellipse(p, bx, by - r * 0.25, r * 1.1, r * 0.55, 'rgba(160,182,205,0.55)')
  for (const [bx, by, r] of bulles) ellipse(p, bx, by, r, r * 0.6, 'rgba(255,255,255,0.95)')
  for (const [bx, by, r] of bulles) ellipse(p, bx - r * 0.2, by + r * 0.2, r * 0.45, r * 0.25, 'rgba(255,255,255,1)')
}

// --- Les drapeaux (France d'un côté de la frontière, Royaume-Uni de l'autre) ---

const PAYS = {
  // Drapeau à plat, dans un canvas de l × h pixels
  fr(ctx, l, h) {
    ;['#0055a4', '#ffffff', '#ef4135'].forEach((c, i) => {
      ctx.fillStyle = c
      ctx.fillRect((i * l) / 3, 0, l / 3 + 1, h)
    })
  },
  uk(ctx, l, h) {
    ctx.fillStyle = '#012169'
    ctx.fillRect(0, 0, l, h)
    ctx.lineCap = 'butt'
    for (const [largeur, couleur] of [[h * 0.2, '#ffffff'], [h * 0.07, '#c8102e']]) {
      ctx.strokeStyle = couleur
      ctx.lineWidth = largeur
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(l, h)
      ctx.moveTo(l, 0)
      ctx.lineTo(0, h)
      ctx.stroke()
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(l / 2 - h / 6, 0, h / 3, h)
    ctx.fillRect(0, h / 3, l, h / 3)
    ctx.fillStyle = '#c8102e'
    ctx.fillRect(l / 2 - h / 10, 0, h / 5, h)
    ctx.fillRect(0, h * 0.4, l, h * 0.2)
  },
}

/** Un drapeau qui ondule au vent, accroché par son bord gauche en (x, y) = coin haut (m) */
function drapeau(p, pays, x, y, l, h, phase = 0) {
  const lp = Math.max(8, Math.round(l * p.sx))
  const hp = Math.max(6, Math.round(h * p.sy))
  const plat = document.createElement('canvas')
  plat.width = lp
  plat.height = hp
  PAYS[pays](plat.getContext('2d'), lp, hp)
  const tranches = 16
  const amplitude = h * 0.12 * p.sy
  for (let i = 0; i < tranches; i++) {
    const u = i / tranches
    const onde = Math.sin(u * Math.PI * 2.2 + phase)
    const dy = onde * amplitude * u // le bord du mât ne bouge pas
    const sx = Math.floor(u * lp)
    const sl = Math.ceil(lp / tranches) + 1
    p.ctx.drawImage(plat, sx, 0, sl, hp, p.X(x) + sx, p.Y(y) + dy, sl, hp)
    // plis : un peu d'ombre et de lumière selon la pente de l'onde
    const pente = Math.cos(u * Math.PI * 2.2 + phase)
    p.ctx.fillStyle = pente > 0 ? `rgba(0,0,0,${0.18 * pente * u})` : `rgba(255,255,255,${-0.2 * pente * u})`
    p.ctx.fillRect(p.X(x) + sx, p.Y(y) + dy, sl, hp)
  }
}

function mat(p, x, sol, hauteur) {
  rect(p, x - 0.06, sol, 0.12, hauteur, '#c9cdd2')
  rect(p, x - 0.06, sol, 0.04, hauteur, '#8d949b')
  ellipse(p, x, sol + hauteur + 0.08, 0.12, 0.12, '#d8b046') // boule dorée
}

// Calque des drapeaux : deux grands mâts, et des guirlandes de petits drapeaux entre des poteaux
function calqueDrapeaux(pays, graine) {
  return {
    nom: `drapeaux-${pays}`, pays, distance: 7.5, bas: -6, haut: 9, motif: 60, vitesse: 21, graine,
    dessin(p) {
      const sol = -1.2
      for (const x of [9, 41]) {
        mat(p, x, sol, 6.6)
        drapeau(p, pays, x + 0.06, sol + 6.5, 2.4, pays === 'uk' ? 1.2 : 1.6, p.alea() * 6)
      }
      // guirlande : un câble qui pend entre deux poteaux, avec de petits drapeaux
      for (const [a, b] of [[18, 31], [48, 58]]) {
        for (const x of [a, b]) {
          rect(p, x - 0.07, sol, 0.14, 4.2, '#7a5a3c')
          rect(p, x - 0.07, sol, 0.05, 4.2, '#5b4330')
        }
        const y = (t) => sol + 4.0 - Math.sin(t * Math.PI) * 0.9 // chaînette (approchée)
        p.ctx.strokeStyle = '#3b3b3b'
        p.ctx.lineWidth = 0.03 * p.sx
        p.ctx.beginPath()
        for (let k = 0; k <= 20; k++) p.ctx[k ? 'lineTo' : 'moveTo'](p.X(a + (b - a) * (k / 20)), p.Y(y(k / 20)))
        p.ctx.stroke()
        const nb = Math.round((b - a) / 1.1)
        for (let k = 1; k < nb; k++) {
          const t = k / nb
          drapeau(p, pays, a + (b - a) * t - 0.25, y(t), 0.5, pays === 'uk' ? 0.25 : 0.34, k)
        }
      }
    },
  }
}
const DRAPEAUX = [calqueDrapeaux('fr', 11), calqueDrapeaux('uk', 12)]

const NATURE = [
  {
    nom: 'ciel', distance: 70, bas: -90, haut: 70, motif: 160, vitesse: 1.5, hauteur: 1024, largeur: 1024, graine: 1,
    dessin(p) {
      degrade(p, [[70, '#2a6fbf'], [30, '#5fa6dc'], [10, '#a9d4ee'], [3, '#e7f1ec'], [1.4, '#f4ead2'], [1.3, '#9bb48a'], [-90, '#5d7f4c']])
      // soleil et son halo
      const sx = 0.3 * p.motif
      const halo = p.ctx.createRadialGradient(p.X(sx), p.Y(34), 0, p.X(sx), p.Y(34), 22 * p.sx)
      halo.addColorStop(0, 'rgba(255,250,225,0.95)')
      halo.addColorStop(0.15, 'rgba(255,240,190,0.55)')
      halo.addColorStop(1, 'rgba(255,240,190,0)')
      p.ctx.fillStyle = halo
      p.ctx.fillRect(p.X(sx - 22), p.Y(56), 44 * p.sx, 44 * p.sy)
      ellipse(p, sx, 34, 2.2, 2.2, '#fffbe8')
      for (let i = 0; i < 8; i++) nuage(p, p.alea() * p.motif, 16 + p.alea() * 32, 3 + p.alea() * 4)
      // montagnes lointaines, bleutées, avec de la neige sur les sommets
      const montagnes = crete(p.alea, 7, 7, 6)
      reliefDegrade(p, montagnes, 20, 2, ['#8ea6c2', '#a9bcd0'])
      p.ctx.fillStyle = 'rgba(246,250,252,0.95)'
      p.ctx.beginPath()
      const neige = (x) => Math.max(0, montagnes(x, p.motif) - 11) * 0.7
      for (let i = 0; i <= 256; i++) {
        const x = (i / 256) * p.motif
        p.ctx[i ? 'lineTo' : 'moveTo'](p.X(x), p.Y(montagnes(x, p.motif)))
      }
      for (let i = 256; i >= 0; i--) {
        const x = (i / 256) * p.motif
        p.ctx.lineTo(p.X(x), p.Y(montagnes(x, p.motif) - neige(x)))
      }
      p.ctx.fill()
      // brume au pied des montagnes (perspective atmosphérique)
      const brume = p.ctx.createLinearGradient(0, p.Y(9), 0, p.Y(1.5))
      brume.addColorStop(0, 'rgba(235,242,246,0)')
      brume.addColorStop(1, 'rgba(235,242,246,0.75)')
      p.ctx.fillStyle = brume
      p.ctx.fillRect(0, p.Y(9), p.largeur, p.Y(1.5) - p.Y(9))
      reliefDegrade(p, crete(p.alea, 2.6, 2.4, 7), 6, 0, ['#88a98f', '#7a9c78'])
    },
  },
  {
    nom: 'collines', distance: 30, bas: -40, haut: 20, motif: 100, vitesse: 7, graine: 2,
    dessin(p) {
      const sol = crete(p.alea, 1, 3, 4)
      // arbres et maisons posés sur la crête (dessinés avant la colline : leur pied est caché)
      for (let i = 0; i < 46; i++) {
        const x = p.alea() * p.motif
        const r = 0.9 + p.alea() * 1.2
        const y = sol(x, p.motif) + 0.7
        ellipse(p, x + 0.2, y - 0.1, r, r * 1.3, '#355f2d')
        ellipse(p, x - 0.15, y + 0.15, r * 0.75, r, choisir(p.alea, ['#5d8a43', '#6a9a4a', '#4f7f3c']))
      }
      // un village : maisons (murs, toit, fenêtres, cheminée) et un clocher
      const village = p.alea() * p.motif
      for (let i = 0; i < 5; i++) {
        const x = village + i * 3.1 + p.alea()
        const y = sol(x, p.motif) - 0.4
        const l = 2 + p.alea() * 0.8
        const toit = choisir(p.alea, ['#b8432a', '#a33a26', '#5b6670'])
        rect(p, x, y, l, 1.6, '#f1e7d2')
        rect(p, x + l * 0.65, y, l * 0.35, 1.6, '#ddd0b6') // côté à l'ombre
        rect(p, x + l * 0.2, y + 0.6, 0.35, 0.45, '#5a6b78')
        rect(p, x + l * 0.55, y + 0.6, 0.35, 0.45, '#5a6b78')
        rect(p, x + l * 0.7, y + 1.9, 0.25, 0.7, '#8a5a44')
        p.ctx.fillStyle = toit
        p.ctx.beginPath()
        p.ctx.moveTo(p.X(x - 0.3), p.Y(y + 1.6))
        p.ctx.lineTo(p.X(x + l / 2), p.Y(y + 2.7))
        p.ctx.lineTo(p.X(x + l + 0.3), p.Y(y + 1.6))
        p.ctx.fill()
      }
      const cx = village + 7.5
      const cy = sol(cx, p.motif) - 0.4
      rect(p, cx, cy, 1.3, 4.2, '#e6dcc6')
      rect(p, cx + 0.45, cy + 3, 0.4, 0.6, '#3d4650')
      p.ctx.fillStyle = '#4b5560'
      p.ctx.beginPath()
      p.ctx.moveTo(p.X(cx - 0.15), p.Y(cy + 4.2))
      p.ctx.lineTo(p.X(cx + 0.65), p.Y(cy + 7))
      p.ctx.lineTo(p.X(cx + 1.45), p.Y(cy + 4.2))
      p.ctx.fill()
      reliefDegrade(p, sol, 5, -12, ['#7fae55', '#5f8f42'])
      // champs en patchwork sur la colline (bandes de cultures), puis haies
      p.ctx.save()
      p.ctx.beginPath()
      p.ctx.moveTo(0, p.hauteur)
      for (let i = 0; i <= 256; i++) {
        const x = (i / 256) * p.motif
        p.ctx.lineTo(p.X(x), p.Y(sol(x, p.motif) - 0.4))
      }
      p.ctx.lineTo(p.largeur, p.hauteur)
      p.ctx.clip()
      for (let x = 0; x < p.motif; x += 6 + p.alea() * 8) {
        const l = 5 + p.alea() * 8
        const couleur = choisir(p.alea, ['rgba(214,196,104,0.55)', 'rgba(150,186,84,0.5)', 'rgba(196,170,90,0.45)', 'rgba(120,160,70,0.4)'])
        p.ctx.fillStyle = couleur
        p.ctx.beginPath()
        p.ctx.moveTo(p.X(x), p.Y(5))
        p.ctx.lineTo(p.X(x + l), p.Y(5))
        p.ctx.lineTo(p.X(x + l + 3), p.Y(-8))
        p.ctx.lineTo(p.X(x + 3), p.Y(-8))
        p.ctx.fill()
        rect(p, x + l, -8, 0.35, 13, 'rgba(50,85,35,0.6)') // haie
      }
      p.ctx.restore()
      reliefDegrade(p, crete(p.alea, -3, 1.5, 3), -1.5, -8, ['#8cb862', '#76a04f']) // un pré plus clair devant
    },
  },
  {
    nom: 'arbres', distance: 12, bas: -20, haut: 14, motif: 70, vitesse: 18, graine: 3,
    dessin(p) {
      const sol = -1.5
      const sol2 = (x) => sol + 0.25 * Math.sin((2 * Math.PI * 3 * x) / p.motif) // le pré ondule un peu
      for (let i = 0; i < 18; i++) {
        const x = p.alea() * p.motif
        const h = 5 + p.alea() * 5
        // ombre portée au sol
        ellipse(p, x + h * 0.12, sol2(x) + 0.1, h * 0.28, 0.25, 'rgba(30,55,20,0.35)')
        if (p.alea() < 0.35) sapin(p, x, sol2(x), h)
        else feuillu(p, x, sol2(x), h, choisir(p.alea, [['#2f5f2b', '#47803a', '#79ad55'], ['#355f28', '#55893c', '#8bb85e'], ['#3b5f2a', '#6a8f3a', '#a5c264']]))
      }
      for (let i = 0; i < 10; i++) {
        const x = p.alea() * p.motif
        ellipse(p, x, sol2(x) + 0.3, 0.9 + p.alea(), 0.6, '#4c7d36') // buissons
        ellipse(p, x - 0.2, sol2(x) + 0.45, 0.5, 0.3, '#6c9c48')
      }
      const g = p.ctx.createLinearGradient(0, p.Y(sol), 0, p.Y(-20))
      g.addColorStop(0, '#93bd60')
      g.addColorStop(1, '#6e9a45')
      relief(p, sol2, g)
      for (let i = 0; i < 40; i++) rect(p, p.alea() * p.motif, -20, 0.35, 18.3, 'rgba(60,90,30,0.1)') // sillons
      // clôture en bois le long du pré
      for (let x = 0; x < p.motif; x += 2.5) rect(p, x, sol2(x) - 0.6, 0.1, 1.1, '#7a5a3c')
      for (const y of [-0.9, -0.4]) rect(p, 0, sol + y, p.motif, 0.06, '#8b6a48')
    },
  },
  {
    nom: 'talus', distance: 4.2, bas: -8, haut: 7, motif: 40, vitesse: 25, graine: 4,
    dessin(p) {
      // poteaux de la caténaire, tous les 20 m, et le câble
      for (const x of [6, 26]) {
        rect(p, x, -1, 0.25, 7.2, '#5b6066')
        rect(p, x, -1, 0.08, 7.2, '#7d838a')
        rect(p, x - 1.6, 5.6, 1.85, 0.12, '#5b6066')
        rect(p, x - 1.55, 5.45, 0.06, 0.25, '#b9a37a') // isolateur
      }
      rect(p, 0, 5.4, p.motif, 0.04, '#2b2d30')
      rect(p, 0, 5.9, p.motif, 0.03, '#2b2d30')
      const sol = crete(p.alea, -0.6, 0.25, 6)
      for (let i = 0; i < 16; i++) {
        const x = p.alea() * p.motif
        const r = 0.6 + p.alea() * 0.8
        ellipse(p, x, sol(x, p.motif) + 0.2, r, 0.5 + p.alea() * 0.5, '#3a662a')
        ellipse(p, x - r * 0.2, sol(x, p.motif) + 0.35, r * 0.6, 0.3, '#5a8c3b')
      }
      const g = p.ctx.createLinearGradient(0, p.Y(0), 0, p.Y(-8))
      g.addColorStop(0, '#77a046')
      g.addColorStop(1, '#4f7430')
      relief(p, sol, g)
      for (let i = 0; i < 260; i++) {
        const x = p.alea() * p.motif
        const h = 0.2 + p.alea() * 0.25
        rect(p, x, sol(x, p.motif) - h + 0.05, 0.04, h, choisir(p.alea, ['rgba(40,70,20,0.55)', 'rgba(120,160,60,0.6)'])) // brins d'herbe
      }
      for (let i = 0; i < 50; i++) {
        // fleurs des champs
        const x = p.alea() * p.motif
        ellipse(p, x, sol(x, p.motif) - 0.05 - p.alea() * 0.5, 0.07, 0.07, choisir(p.alea, ['#ffffff', '#f6d44a', '#e8483a', '#c9a0e8']))
      }
    },
  },
]

const TUNNEL = [
  {
    nom: 'tunnel', distance: PAROI, bas: -8, haut: 9, motif: 24, vitesse: V, graine: 5,
    dessin(p) {
      degrade(p, [[9, '#0c0b0a'], [3, '#24221f'], [0, '#1f1d1b'], [-8, '#090908']])
      for (let i = 0; i < 400; i++) {
        rect(p, p.alea() * p.motif, -8 + p.alea() * 17, 0.3, 0.15, `rgba(255,255,255,${0.02 + p.alea() * 0.03})`)
      }
      for (let x = 0; x < p.motif; x += 3) {
        rect(p, x, -8, 0.08, 17, '#12110f') // joints des voussoirs
        rect(p, x + 0.08, -8, 0.04, 17, 'rgba(255,255,255,0.05)')
      }
      for (const y of [0.4, 0.55, 2.9]) rect(p, 0, y, p.motif, 0.06, '#0d0d0c') // câbles
      rect(p, 7, 1.0, 0.3, 0.2, '#2e8b57') // panneau de secours vert
      for (const x of [0, 12]) {
        // lampes, avec leur halo
        const g = p.ctx.createRadialGradient(p.X(x + 0.4), p.Y(2.4), 0, p.X(x + 0.4), p.Y(2.4), 2.5 * p.sx)
        g.addColorStop(0, 'rgba(255,205,130,0.45)')
        g.addColorStop(1, 'rgba(255,205,130,0)')
        p.ctx.fillStyle = g
        p.ctx.fillRect(p.X(x - 2.5), p.Y(5), 5.8 * p.sx, 5 * p.sy)
        rect(p, x, 2.33, 0.8, 0.14, '#fff2c8')
      }
    },
  },
]

const SOUS_MARIN = [
  {
    nom: 'eau', distance: 60, bas: -80, haut: 60, motif: 140, vitesse: 1.2, hauteur: 1024, largeur: 1024, graine: 6,
    dessin(p) {
      degrade(p, [[60, '#5cc3e0'], [12, '#1d7aa6'], [-10, '#0b3f66'], [-80, '#031a2e']])
      for (let i = 0; i < 9; i++) {
        // rayons de lumière venus de la surface
        const x = p.alea() * p.motif
        const l = 2 + p.alea() * 4
        p.ctx.fillStyle = 'rgba(210,245,255,0.07)'
        p.ctx.beginPath()
        p.ctx.moveTo(p.X(x), p.Y(60))
        p.ctx.lineTo(p.X(x + l), p.Y(60))
        p.ctx.lineTo(p.X(x + l * 3 + 10), p.Y(-20))
        p.ctx.lineTo(p.X(x + 10), p.Y(-20))
        p.ctx.fill()
      }
      for (let i = 0; i < 300; i++) ellipse(p, p.alea() * p.motif, -60 + p.alea() * 110, 0.15, 0.15, 'rgba(255,255,255,0.12)')
      relief(p, crete(p.alea, -6, 4), '#0a3352') // fond marin lointain
    },
  },
  {
    nom: 'fond', distance: 20, bas: -30, haut: 12, motif: 90, vitesse: 6, graine: 7,
    dessin(p) {
      const sable = crete(p.alea, -4, 1.5, 4)
      for (let i = 0; i < 22; i++) {
        // algues qui ondulent
        const x = p.alea() * p.motif
        const h = 3 + p.alea() * 5
        const y0 = sable(x, p.motif)
        p.ctx.strokeStyle = choisir(p.alea, ['#2f8a5a', '#3c9e62', '#23704a'])
        p.ctx.lineWidth = 0.35 * p.sx
        p.ctx.lineCap = 'round'
        p.ctx.beginPath()
        p.ctx.moveTo(p.X(x), p.Y(y0))
        p.ctx.bezierCurveTo(p.X(x + 1), p.Y(y0 + h / 3), p.X(x - 1), p.Y(y0 + (2 * h) / 3), p.X(x + 0.5), p.Y(y0 + h))
        p.ctx.stroke()
      }
      for (let i = 0; i < 10; i++) {
        // coraux branchus
        const x = p.alea() * p.motif
        const y0 = sable(x, p.motif)
        p.ctx.strokeStyle = choisir(p.alea, ['#e86a5a', '#f2a03d', '#c45ab0'])
        p.ctx.lineWidth = 0.25 * p.sx
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (p.alea() - 0.5) * 1.6
          const r = 1 + p.alea() * 1.5
          p.ctx.beginPath()
          p.ctx.moveTo(p.X(x), p.Y(y0))
          p.ctx.lineTo(p.X(x + Math.cos(a) * r), p.Y(y0 - Math.sin(a) * r))
          p.ctx.stroke()
        }
      }
      for (let i = 0; i < 8; i++) {
        const x = p.alea() * p.motif
        ellipse(p, x, sable(x, p.motif), 1 + p.alea() * 2, 0.8 + p.alea(), '#4f5d63') // rochers
      }
      relief(p, sable, '#c8b27a')
      relief(p, crete(p.alea, -7, 0.8, 3), '#a8915c')
    },
  },
  {
    nom: 'poissons', distance: 9, bas: -12, haut: 12, motif: 60, vitesse: 12, graine: 8,
    dessin(p) {
      for (let b = 0; b < 6; b++) {
        // un banc de poissons
        const cx = p.alea() * p.motif
        const cy = -4 + p.alea() * 12
        const couleur = choisir(p.alea, ['#f2b33d', '#ff7f50', '#cfd8dc', '#ffd54f'])
        const taille = 0.3 + p.alea() * 0.4
        for (let i = 0; i < 6 + p.alea() * 8; i++) {
          const x = cx + (p.alea() - 0.5) * 6
          const y = cy + (p.alea() - 0.5) * 3
          ellipse(p, x, y, taille, taille * 0.4, couleur)
          p.ctx.beginPath()
          p.ctx.moveTo(p.X(x + taille * 0.8), p.Y(y))
          p.ctx.lineTo(p.X(x + taille * 1.5), p.Y(y + taille * 0.4))
          p.ctx.lineTo(p.X(x + taille * 1.5), p.Y(y - taille * 0.4))
          p.ctx.fill()
          ellipse(p, x - taille * 0.55, y + taille * 0.08, taille * 0.07, taille * 0.07, '#1b1b18')
        }
      }
      for (let i = 0; i < 2; i++) {
        // méduses
        const x = p.alea() * p.motif
        const y = 2 + p.alea() * 6
        p.ctx.fillStyle = 'rgba(240,170,220,0.85)'
        p.ctx.beginPath()
        p.ctx.ellipse(p.X(x), p.Y(y), 0.6 * p.sx, 0.5 * p.sy, 0, Math.PI, 0)
        p.ctx.fill()
        p.ctx.strokeStyle = 'rgba(240,170,220,0.85)'
        p.ctx.lineWidth = 0.06 * p.sx
        for (let k = -2; k <= 2; k++) {
          p.ctx.beginPath()
          p.ctx.moveTo(p.X(x + k * 0.22), p.Y(y))
          p.ctx.quadraticCurveTo(p.X(x + k * 0.22 + 0.3), p.Y(y - 0.7), p.X(x + k * 0.22), p.Y(y - 1.4))
          p.ctx.stroke()
        }
      }
      p.ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      p.ctx.lineWidth = 0.04 * p.sx
      for (let i = 0; i < 40; i++) {
        // bulles
        const r = 0.05 + p.alea() * 0.12
        p.ctx.beginPath()
        p.ctx.ellipse(p.X(p.alea() * p.motif), p.Y(-6 + p.alea() * 16), r * p.sx, r * p.sy, 0, 0, Math.PI * 2)
        p.ctx.stroke()
      }
    },
  },
  {
    nom: 'verre', distance: PAROI, bas: -8, haut: 9, motif: 18, vitesse: V, graine: 9,
    dessin(p) {
      // Le tunnel est en verre : on ne dessine que sa structure, l'eau se voit entre les arceaux
      rect(p, 0, -8, p.motif, 6.8, '#3e4c53') // plancher du tunnel
      rect(p, 0, -1.25, p.motif, 0.1, '#8fa6b0')
      rect(p, 0, 8.4, p.motif, 0.6, '#3e4c53')
      rect(p, 0, 4.5, p.motif, 0.05, 'rgba(190,225,235,0.9)') // joint entre deux vitres
      for (let x = 0; x < p.motif; x += 6) {
        rect(p, x, -1.2, 0.36, 9.6, '#5c6f78') // arceaux métalliques
        rect(p, x + 0.06, -1.2, 0.12, 9.6, '#a9bcc4')
        for (let y = -0.8; y < 8.4; y += 0.9) ellipse(p, x + 0.27, y, 0.04, 0.04, '#2c363b') // rivets
      }
    },
  },
]

// Façade d'une entrée de tunnel : un plan perpendiculaire à la voie, de chaque côté.
// u = distance depuis la paroi du tunnel (0 = bord de la voie, avec le portail en pierre).
const FZ = 90
function facade(sousMarin) {
  return {
    motif: FZ, bas: -80, haut: 70, largeur: 1024, hauteur: 1024, graine: 10,
    dessin(p) {
      // Sous l'eau, le tunnel de verre a de l'eau derrière : la façade va jusqu'en haut, avec du ciel peint
      if (sousMarin) degrade(p, [[70, '#3f86cc'], [20, '#8cc4e6'], [2, '#dceff4'], [-80, '#dceff4']])
      const sommet = (u) => 22 + u * 0.3 + 4 * Math.sin(u * 0.21) + 2 * Math.sin(u * 0.53 + 1)
      relief(p, sommet, sousMarin ? '#8a7a5c' : '#6b7a55') // montagne (ou falaise au bord de la mer)
      // Ombre en bas de la pente, pour lui donner du relief
      const ombre = p.ctx.createLinearGradient(0, p.Y(40), 0, p.Y(-1))
      ombre.addColorStop(0, 'rgba(0,0,0,0)')
      ombre.addColorStop(1, 'rgba(20,25,15,0.45)')
      p.ctx.fillStyle = ombre
      p.ctx.fillRect(0, p.Y(40), p.largeur, p.Y(-1) - p.Y(40))
      for (let y = 2; y < 50; y += 3 + p.alea() * 3) {
        // strates de roche
        rect(p, p.alea() * 10, y, FZ, 0.25 + p.alea() * 0.3, sousMarin ? 'rgba(90,70,45,0.45)' : 'rgba(70,72,60,0.4)')
      }
      for (let i = 0; i < 60; i++) {
        const u = 3 + p.alea() * (FZ - 3)
        ellipse(p, u, -1 + p.alea() * (sommet(u) - 3), 1 + p.alea() * 3, 0.6 + p.alea() * 2, 'rgba(60,60,55,0.35)') // rochers
      }
      for (let i = 0; i < 120; i++) {
        // arbres (buissons secs sur la falaise)
        const u = 3 + p.alea() * (FZ - 3)
        const y = -1 + p.alea() * (sommet(u) - 1)
        ellipse(p, u, y, 0.8 + p.alea() * 1.4, 1 + p.alea() * 1.5, sousMarin ? '#6f6a3f' : choisir(p.alea, ['#3f6b35', '#2f5e34', '#4e7b3c']))
      }
      rect(p, 0, -80, FZ, 78.8, sousMarin ? '#c8b27a' : '#4f5b3e') // sol
      // Portail : pierres taillées (béton sous l'eau), joints, et l'ombre du trou
      rect(p, 0, -1.2, 2.4, 8.8, sousMarin ? '#9aa3a8' : '#8b8173')
      for (let y = -1.2, rang = 0; y < 7.6; y += 0.6, rang++) {
        rect(p, 0, y, 2.4, 0.05, 'rgba(0,0,0,0.35)')
        rect(p, rang % 2 ? 0.8 : 1.6, y, 0.05, 0.6, 'rgba(0,0,0,0.35)')
      }
      rect(p, 0, -1.2, 0.3, 8.8, '#1a1917')
    },
  }
}

// --- Construction ---

const racine = new Group()
const couches = [] // textures qui défilent : { texture, vitesse, motif, sens }

// Sous l'eau, le paysage est découpé là où passe le tunnel (sinon on le verrait à travers le verre).
// Avec clipIntersection, n'est coupé que ce qui est à la fois après le début et avant la fin du tunnel.
const debutTunnel = new Plane(new Vector3(-1, 0, 0), 0) // côté négatif : x > début
const finTunnel = new Plane(new Vector3(1, 0, 0), 0) // côté négatif : x < fin

const textures = new Map() // un dessin par calque, partagé par toutes ses copies
function ajouterCalques(parent, calques, { longueur, x = 0, vitesseSupport = 0, decoupe = false }) {
  const plans = []
  for (const calque of calques) {
    if (!textures.has(calque)) textures.set(calque, creerTexture(calque, longueur))
    for (const cote of [-1, 1]) {
      const t = textures.get(calque).clone() // chaque plan défile avec son propre décalage
      t.offset.x = cote === 1 ? 0.37 : 0 // les deux côtés ne montrent pas la même chose en face
      // MeshBasicMaterial : le décor n'est pas éclairé par les lampes du wagon
      const materiau = new MeshBasicMaterial({ map: t, alphaTest: 0.4, toneMapped: false })
      if (decoupe) {
        materiau.clippingPlanes = [debutTunnel, finTunnel]
        materiau.clipIntersection = true
      }
      const plan = new Mesh(new PlaneGeometry(longueur, calque.haut - calque.bas), materiau)
      plan.position.set(x, (calque.haut + calque.bas) / 2, cote * calque.distance)
      plan.rotation.y = cote === 1 ? Math.PI : 0 // face tournée vers le wagon
      parent.add(plan)
      plans.push(plan)
      // Le train roule vers +x : le paysage file vers -x. Côté z > 0, le plan est retourné, donc on inverse.
      // Un calque accroché au tunnel avance déjà à V avec lui : son image ne défile que de la différence.
      const vitesse = calque.vitesse - vitesseSupport
      if (vitesse) couches.push({ texture: t, vitesse, motif: calque.motif, sens: -cote })
    }
  }
  return plans
}

ajouterCalques(racine, NATURE, { longueur: LONGUEUR, decoupe: props.sousMarin })

// Drapeaux le long de la voie : français tant que le site est en français (on est en France), britanniques en anglais.
// La langue change à mi-tunnel (passage de la frontière) : les drapeaux changent pendant qu'on ne voit que le tunnel.
const drapeaux = Object.fromEntries(
  DRAPEAUX.map((calque) => [calque.pays, ajouterCalques(racine, [calque], { longueur: LONGUEUR, decoupe: props.sousMarin })]),
)
function montrerDrapeaux() {
  const pays = langue.value === 'en' ? 'uk' : 'fr'
  for (const [cle, plans] of Object.entries(drapeaux)) for (const plan of plans) plan.visible = cle === pays
}
montrerDrapeaux()
watch(langue, montrerDrapeaux)

// Deux tunnels identiques, espacés d'un tour (2 × LT) : quand l'un sort du champ derrière, l'autre arrive devant
const texFacade = creerTexture(facade(props.sousMarin), FZ)
const tunnels = [0, 1].map(() => {
  const groupe = new Group() // x = 0 du groupe : l'entrée du tunnel ; x = LT : la sortie
  ajouterCalques(groupe, props.sousMarin ? SOUS_MARIN : TUNNEL, { longueur: LT, x: LT / 2, vitesseSupport: V })
  for (const x of [0, LT]) {
    for (const cote of [-1, 1]) {
      const plan = new Mesh(
        new PlaneGeometry(FZ, 150),
        new MeshBasicMaterial({ map: texFacade, alphaTest: 0.4, side: DoubleSide, toneMapped: false }),
      )
      plan.position.set(x, -5, cote * (PAROI + FZ / 2))
      plan.rotation.y = (-cote * Math.PI) / 2 // u = 0 (le portail) au bord de la voie
      groupe.add(plan)
    }
  }
  racine.add(groupe)
  return groupe
})

const { renderer } = useTres()
renderer.localClippingEnabled = true

// --- Animation ---

let temps = 1 // au départ, la sortie du tunnel précédent est déjà 25 m derrière
let tauAvant = temps
let dedans = false
const { onBeforeRender } = useLoop()
onBeforeRender(({ delta }) => {
  const dt = Math.min(delta, 0.1) // retour sur l'onglet : pas de saut géant
  temps += dt
  const tau = temps % (2 * DUREE) // 0 → DUREE : dehors ; DUREE → 2 DUREE : dans le tunnel
  const entree = V * (DUREE - tau) // x de l'entrée du tunnel : passe au milieu du wagon à tau = DUREE
  tunnels[0].position.x = entree
  tunnels[1].position.x = entree - 2 * LT

  // Le tunnel le plus proche du wagon : c'est lui qui découpe le paysage et assombrit le wagon
  const proche = Math.abs(entree + LT / 2) < Math.abs(entree - 1.5 * LT) ? entree : entree - 2 * LT
  debutTunnel.constant = proche
  finTunnel.constant = -(proche + LT)

  // Part du wagon (x de -10 à 10) déjà dans le tunnel : la lumière baisse progressivement
  const couvert = Math.max(0, Math.min(DEMI_WAGON, proche + LT) - Math.max(-DEMI_WAGON, proche)) / (2 * DEMI_WAGON)
  trajet.nuit = couvert
  if (couvert > 0.5 !== dedans) {
    dedans = !dedans
    emit('tunnel', dedans)
  }
  if (tauAvant < 1.5 * DUREE && tau >= 1.5 * DUREE) emit('frontiere') // milieu du tunnel
  tauAvant = tau

  for (const c of couches) c.texture.offset.x = (c.texture.offset.x + (c.sens * c.vitesse * dt) / c.motif) % 1
})

// Le décor est refait en passant d'un wagon « terre » à un wagon « mer » (SceneWagon.vue, :key), même en plein
// tunnel : le nouveau repart dehors, donc on prévient qu'on est sorti (thème clair, fin du tremblement)
onBeforeUnmount(() => {
  if (dedans) emit('tunnel', false)
})

onUnmounted(() => {
  trajet.nuit = 0
  racine.traverse((o) => {
    if (!o.isMesh) return
    o.geometry.dispose()
    o.material.map.dispose()
    o.material.dispose()
  })
})
</script>

<template>
  <primitive :object="racine" />
</template>
