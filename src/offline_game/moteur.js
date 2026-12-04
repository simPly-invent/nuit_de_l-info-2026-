// ------------------------------------------------------------------
// moteur.js : le jeu « Hors ligne express ».
//
// Une locomotive composte les billets du réseau pendant que quatre bugs HTTP
// la poursuivent. Un Wi-Fi les « patche » quelques secondes : on peut alors les
// renvoyer au serveur. Tout est calculé et dessiné ici, dans un <canvas>,
// sans aucun fichier externe : le jeu démarre même sans réseau.
//
// Utilisation : const jeu = creerJeu(canvas, { surHud }) ; jeu.direction('gauche') ; jeu.detruire()
// ------------------------------------------------------------------

import { construireAtlas, BUGS, NOMS_BONUS } from './sprites.js'
import { sons, activer as activerSon, sireneEnCours, arreterSirene, suspendre as suspendreSon } from './sons.js'
import {
  PLAN, LARGEUR, HAUTEUR, PORTE, SORTIE, MAISON_Y, DEPART,
  HAUT, BAS, GAUCHE, DROITE, AUCUNE, DIRECTIONS, opposee, estLibre, nouveauxBillets,
} from './labyrinthe.js'

const T = 16 // taille d'une case en pixels « logiques » (celle des sprites)
const BANDEAU = 0 // le score est affiché en HTML, au-dessus du canvas
const L_LOGIQUE = LARGEUR * T
const H_LOGIQUE = HAUTEUR * T + BANDEAU

const VITESSE_BASE = 7.6 // cases par seconde à 100 %
const POINTS_BONUS = [100, 300, 500, 700, 1000, 2000]
const COINS = [
  { x: LARGEUR - 2, y: -3 }, // 500 : en haut à droite
  { x: 1, y: -3 }, // 503 : en haut à gauche
  { x: LARGEUR - 1, y: HAUTEUR }, // 408 : en bas à droite
  { x: 0, y: HAUTEUR }, // 404 : en bas à gauche
]
// Alternance dispersion / poursuite (secondes)
const PHASES = [
  ['dispersion', 7], ['poursuite', 20], ['dispersion', 7], ['poursuite', 20],
  ['dispersion', 5], ['poursuite', 20], ['dispersion', 5], ['poursuite', Infinity],
]
const NOMS_DIRECTIONS = { haut: HAUT, bas: BAS, gauche: GAUCHE, droite: DROITE }
// Tampon des virages : on peut demander jusqu'à 2 virages d'avance, chacun valable 2 s
const TAMPON_MAX = 2
const TAMPON_DUREE = 2
// Virage demandé un poil trop tard : accepté si la loco a dépassé le carrefour de moins de 0,3 case
const TOLERANCE_RETARD = 0.3

const reduireAnimations = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function lireRecord() {
  try {
    return Number(localStorage.getItem('jeu-hors-ligne-record')) || 0
  } catch {
    return 0
  }
}
function ecrireRecord(score) {
  try {
    localStorage.setItem('jeu-hors-ligne-record', String(score))
  } catch {
    /* rien */
  }
}

export function creerJeu(canvas, { surHud = () => {} } = {}) {
  const ctx = canvas.getContext('2d')
  const atlas = construireAtlas()
  const calqueDecor = document.createElement('canvas') // le labyrinthe, dessiné une fois par taille d'écran
  let echelle = 1

  // --- État de la partie ---
  const etat = {
    phase: 'attente', // attente | pret | jeu | mort | gagne | fin
    pause: false,
    score: 0,
    record: lireRecord(),
    vies: 3,
    niveau: 1,
    billets: null, // Uint8Array
    restants: 0,
    total: 0,
    manges: 0,
    chrono: 0, // temps dans la phase en cours
    temps: 0, // temps total (animations)
    phaseMode: 0,
    chronoMode: 0,
    peur: 0, // secondes de Wi-Fi restantes
    combo: 0,
    gel: 0, // petite pause quand on attrape un bug
    vieBonus: false,
    bonus: null, // { nom, points, reste }
    secousse: 0,
    flash: 0,
  }

  // file : virages demandés d'avance [{ d, t }] (t = moment de la demande, en secondes de jeu)
  const loco = { x: DEPART.x, y: DEPART.y, dir: GAUCHE, file: [], decide: false, anim: 0, vapeur: 0, regard: GAUCHE }
  const bugs = BUGS.map((def, i) => ({ i, def, x: 0, y: 0, dir: GAUCHE, decide: false, etat: 'maison', effraye: false, attente: 0, anim: Math.random() }))
  const particules = []
  const textes = []

  // ------------------------------------------------------------------
  // Mise en place
  // ------------------------------------------------------------------
  function nouvellePartie() {
    etat.score = 0
    etat.vies = 3
    etat.niveau = 1
    etat.vieBonus = false
    nouveauNiveau()
  }

  function nouveauNiveau() {
    const { grille, total } = nouveauxBillets()
    etat.billets = grille
    etat.total = total
    etat.restants = total
    etat.manges = 0
    etat.bonus = null
    replacer()
  }

  // Remet tout le monde au départ (début de niveau ou après une vie perdue)
  function replacer() {
    Object.assign(loco, { x: DEPART.x, y: DEPART.y, dir: GAUCHE, file: [], decide: false, regard: GAUCHE })
    const departs = [
      { x: SORTIE.x, y: SORTIE.y, etat: 'libre', attente: 0 },
      { x: 10, y: MAISON_Y, etat: 'maison', attente: 0.5 },
      { x: 8.5, y: MAISON_Y, etat: 'maison', attente: 3.5 },
      { x: 11.5, y: MAISON_Y, etat: 'maison', attente: 7 },
    ]
    bugs.forEach((bug, i) => {
      const d = departs[i]
      // Plus le niveau monte, plus les bugs sortent vite du serveur
      Object.assign(bug, { ...d, attente: d.attente / (1 + (etat.niveau - 1) * 0.35), dir: i === 0 ? GAUCHE : HAUT, decide: false, effraye: false })
    })
    etat.peur = 0
    etat.phaseMode = 0
    etat.chronoMode = 0
    etat.gel = 0
    etat.phase = etat.phase === 'attente' ? 'attente' : 'pret'
    etat.chrono = 0
    particules.length = 0
    textes.length = 0
    hud()
  }

  function hud() {
    surHud({ score: etat.score, record: etat.record, vies: etat.vies, niveau: etat.niveau, phase: etat.phase, pause: etat.pause })
  }

  // ------------------------------------------------------------------
  // Vitesses (en cases / seconde)
  // ------------------------------------------------------------------
  const facteurNiveau = () => Math.min(1 + (etat.niveau - 1) * 0.05, 1.3)

  function vitesseLoco() {
    return VITESSE_BASE * facteurNiveau() * (etat.peur > 0 ? 0.92 : 0.82)
  }

  function vitesseBug(bug) {
    const base = VITESSE_BASE * facteurNiveau()
    if (bug.etat === 'yeux') return base * 1.7
    if (bug.etat === 'maison' || bug.etat === 'sortie' || bug.etat === 'rentre') return base * 0.45
    if (Math.round(bug.y) === 7 && (bug.x < 4 || bug.x > LARGEUR - 5)) return base * 0.45 // ralentis dans le tunnel
    if (bug.effraye) return base * 0.5
    let v = base * 0.76
    // Le 500 s'énerve quand il reste peu de billets
    if (bug.i === 0 && etat.restants < 30) v *= etat.restants < 12 ? 1.12 : 1.06
    return v
  }

  // ------------------------------------------------------------------
  // Déplacement de case en case
  // Une entité roule toujours sur un seul axe ; à chaque centre de case, elle
  // décide de sa suite (choisir). La boucle consomme la distance du tour, même
  // si elle traverse plusieurs centres (images lentes).
  // ------------------------------------------------------------------
  function avancer(e, distance, choisir) {
    let garde = 0
    while (distance > 1e-6 && garde++ < 8) {
      const auCentre = Math.abs(e.x - Math.round(e.x)) < 1e-6 && Math.abs(e.y - Math.round(e.y)) < 1e-6
      if (auCentre && !e.decide) {
        e.x = Math.round(e.x)
        e.y = Math.round(e.y)
        choisir(e)
        e.decide = true
      }
      if (e.dir === AUCUNE) {
        // À l'arrêt contre un mur : on redécidera à la prochaine image (sinon les touches ne répondent plus)
        e.decide = false
        return
      }
      const horizontal = e.dir.x !== 0
      const p = horizontal ? e.x : e.y
      const s = horizontal ? e.dir.x : e.dir.y
      const cible = s > 0 ? Math.floor(p + 1e-6) + 1 : Math.ceil(p - 1e-6) - 1
      const reste = Math.abs(cible - p)
      if (distance < reste) {
        if (horizontal) e.x += s * distance
        else e.y += s * distance
        e.decide = false
        return
      }
      distance -= reste
      if (horizontal) e.x = cible
      else e.y = cible
      // Tunnel : sorti d'un côté, on revient de l'autre (le dessin est dédoublé, voir dessinerEntite)
      if (e.x < -1) e.x += LARGEUR
      if (e.x > LARGEUR) e.x -= LARGEUR
      e.decide = false
    }
  }

  // Au centre d'une case : prend le premier virage du tampon s'il est possible ici,
  // sinon continue tout droit (ou s'arrête contre le mur). Le virage reste en attente sinon.
  function choisirLoco(e) {
    const cx = Math.round(e.x)
    const cy = Math.round(e.y)
    nettoyerTampon()
    const prochain = e.file[0]?.d
    if (prochain && estLibre(cx + prochain.x, cy + prochain.y)) {
      e.dir = prochain
      e.file.shift()
    } else if (e.dir !== AUCUNE && !estLibre(cx + e.dir.x, cy + e.dir.y)) {
      e.dir = AUCUNE
    }
    if (e.dir !== AUCUNE) e.regard = e.dir
  }

  // Retire les virages trop vieux, et ceux qui vont déjà dans le sens de la marche (rien à faire)
  function nettoyerTampon() {
    const f = loco.file
    while (f.length && (etat.temps - f[0].t > TAMPON_DUREE || (f[0].d === loco.dir && loco.dir !== AUCUNE))) f.shift()
  }

  /** Une direction demandée par le joueur : demi-tour immédiat, virage rattrapé, ou mise en tampon. */
  function demanderDirection(d) {
    const f = loco.file
    nettoyerTampon()
    // Demi-tour : tout de suite, sans attendre un carrefour (et le tampon est oublié)
    if (loco.dir !== AUCUNE && d === opposee(loco.dir)) {
      f.length = 0
      loco.dir = d
      loco.regard = d
      loco.decide = true
      return
    }
    // Virage demandé juste après le carrefour : on recule la loco sur le carrefour et on tourne
    if (!f.length && loco.dir !== AUCUNE && d !== loco.dir && rattraperVirage(d)) return
    if (f.length && f[f.length - 1].d === d) {
      f[f.length - 1].t = etat.temps // même demande répétée (touche maintenue) : on la rafraîchit
      return
    }
    if (!f.length && d === loco.dir) return
    f.push({ d, t: etat.temps })
    if (f.length > TAMPON_MAX) f.shift()
    // À l'arrêt contre un mur : la décision se refait à la prochaine image
    if (loco.dir === AUCUNE) loco.decide = false
  }

  function rattraperVirage(d) {
    const horizontal = loco.dir.x !== 0
    const p = horizontal ? loco.x : loco.y
    const s = horizontal ? loco.dir.x : loco.dir.y
    const centre = s > 0 ? Math.floor(p + 1e-6) : Math.ceil(p - 1e-6) // le carrefour qu'on vient de passer
    const retard = Math.abs(p - centre)
    if (retard < 1e-6 || retard > TOLERANCE_RETARD) return false
    const cx = horizontal ? centre : Math.round(loco.x)
    const cy = horizontal ? Math.round(loco.y) : centre
    if (!estLibre(cx + d.x, cy + d.y)) return false
    // On repart du carrefour dans la nouvelle direction, avec l'avance déjà parcourue
    loco.x = cx + d.x * retard
    loco.y = cy + d.y * retard
    loco.dir = d
    loco.regard = d
    loco.decide = false
    return true
  }

  /** Le carrefour où le prochain virage du tampon sera pris (pour l'afficher), ou null. */
  function carrefourPrevu() {
    const prochain = loco.file[0]?.d
    if (!prochain || loco.dir === AUCUNE) return null
    const horizontal = loco.dir.x !== 0
    const p = horizontal ? loco.x : loco.y
    const s = horizontal ? loco.dir.x : loco.dir.y
    const auCentre = Math.abs(p - Math.round(p)) < 1e-6
    let x = horizontal ? (auCentre ? Math.round(p) : s > 0 ? Math.ceil(p) : Math.floor(p)) : Math.round(loco.x)
    let y = horizontal ? Math.round(loco.y) : auCentre ? Math.round(p) : s > 0 ? Math.ceil(p) : Math.floor(p)
    for (let pas = 0; pas < LARGEUR; pas++) {
      if (estLibre(x + prochain.x, y + prochain.y)) return { x, y, d: prochain }
      if (!estLibre(x + loco.dir.x, y + loco.dir.y)) return null // mur avant tout carrefour : on s'arrêtera
      x += loco.dir.x
      y += loco.dir.y
      if (x < 0 || x >= LARGEUR) return null // tunnel : pas de prévision
    }
    return null
  }

  function cibleDuBug(bug) {
    const lx = Math.round(loco.x)
    const ly = Math.round(loco.y)
    const enDispersion = PHASES[etat.phaseMode][0] === 'dispersion' && !(bug.i === 0 && etat.restants < 30)
    if (enDispersion) return COINS[bug.i]
    const r = loco.regard
    switch (bug.i) {
      case 0: // 500 : droit sur la locomotive
        return { x: lx, y: ly }
      case 1: // 503 : vise 4 cases devant elle, pour lui couper la route
        return { x: lx + r.x * 4, y: ly + r.y * 4 }
      case 2: { // 408 : symétrique du 500 par rapport à 2 cases devant la loco (prise en tenaille)
        const px = lx + r.x * 2
        const py = ly + r.y * 2
        return { x: px * 2 - Math.round(bugs[0].x), y: py * 2 - Math.round(bugs[0].y) }
      }
      default: { // 404 : la poursuit de loin, se perd quand il approche
        const d2 = (bug.x - lx) ** 2 + (bug.y - ly) ** 2
        return d2 > 64 ? { x: lx, y: ly } : COINS[3]
      }
    }
  }

  function choisirBug(bug) {
    const cx = Math.round(bug.x)
    const cy = Math.round(bug.y)
    const passePorte = bug.etat === 'yeux'
    const demiTour = opposee(bug.dir)
    let options = DIRECTIONS.filter((d) => d !== demiTour && estLibre(cx + d.x, cy + d.y, passePorte))
    // Les bugs ne repassent pas par la porte du serveur sans raison
    if (!passePorte) options = options.filter((d) => !(cx + d.x === PORTE.x && cy + d.y === PORTE.y))
    if (!options.length) options = [demiTour]
    if (bug.effraye && bug.etat === 'libre') {
      bug.dir = options[Math.floor(Math.random() * options.length)]
      return
    }
    const cible = bug.etat === 'yeux' ? SORTIE : cibleDuBug(bug)
    let meilleure = options[0]
    let meilleurScore = Infinity
    for (const d of options) {
      const score = (cx + d.x - cible.x) ** 2 + (cy + d.y - cible.y) ** 2
      if (score < meilleurScore) {
        meilleurScore = score
        meilleure = d
      }
    }
    bug.dir = meilleure
  }

  // Les bugs dans le serveur : petits allers-retours, puis sortie par la porte
  function bougerDansServeur(bug, dt) {
    const v = vitesseBug(bug) * dt
    if (bug.etat === 'maison') {
      bug.y += (bug.dir === BAS ? 1 : -1) * v
      if (bug.y < MAISON_Y - 0.35) bug.dir = BAS
      if (bug.y > MAISON_Y + 0.35) bug.dir = HAUT
      bug.attente -= dt
      if (bug.attente <= 0) bug.etat = 'sortie'
      return
    }
    if (bug.etat === 'sortie') {
      if (Math.abs(bug.x - SORTIE.x) > 1e-3) {
        const dx = Math.sign(SORTIE.x - bug.x)
        bug.x += dx * Math.min(v, Math.abs(SORTIE.x - bug.x))
        bug.dir = dx > 0 ? DROITE : GAUCHE
      } else if (bug.y > SORTIE.y) {
        bug.x = SORTIE.x
        bug.y = Math.max(SORTIE.y, bug.y - v)
        bug.dir = HAUT
      } else {
        Object.assign(bug, { x: SORTIE.x, y: SORTIE.y, etat: 'libre', dir: GAUCHE, decide: true })
      }
      return
    }
    if (bug.etat === 'rentre') {
      bug.dir = BAS
      bug.y = Math.min(MAISON_Y, bug.y + v * 2)
      if (bug.y >= MAISON_Y) {
        bug.effraye = false
        bug.etat = 'sortie'
      }
    }
  }

  // ------------------------------------------------------------------
  // Une image de jeu
  // ------------------------------------------------------------------
  function mettreAJour(dt) {
    etat.temps += dt
    etat.chrono += dt
    etat.secousse = Math.max(0, etat.secousse - dt * 2.5)
    etat.flash = Math.max(0, etat.flash - dt * 3)
    mettreAJourEffets(dt)

    if (etat.phase === 'attente' || etat.phase === 'fin') {
      bugs.forEach((bug) => (bug.anim += dt * 4))
      loco.anim += dt * 3
      return
    }
    if (etat.phase === 'pret') {
      if (etat.chrono > 2.1) {
        etat.phase = 'jeu'
        etat.chrono = 0
        hud()
      }
      return
    }
    if (etat.phase === 'mort') {
      if (etat.chrono > 1.8) {
        if (etat.vies <= 0) {
          etat.phase = 'fin'
          etat.chrono = 0
          sons.fin()
          hud()
        } else {
          etat.phase = 'pret'
          replacer()
        }
      }
      return
    }
    if (etat.phase === 'gagne') {
      if (etat.chrono > 2.4) {
        etat.niveau++
        etat.phase = 'pret'
        nouveauNiveau()
        sons.depart()
      }
      return
    }

    // --- phase 'jeu' ---
    if (etat.gel > 0) {
      etat.gel -= dt
      return
    }

    // Chronomètre dispersion / poursuite (en pause pendant le Wi-Fi)
    if (etat.peur > 0) {
      etat.peur -= dt
      if (etat.peur <= 0) {
        etat.peur = 0
        bugs.forEach((bug) => (bug.effraye = false))
      }
    } else {
      etat.chronoMode += dt
      if (etat.chronoMode > PHASES[etat.phaseMode][1]) {
        etat.chronoMode = 0
        etat.phaseMode = Math.min(etat.phaseMode + 1, PHASES.length - 1)
        // Changement de mode : les bugs font demi-tour (on le voit, et ça laisse une chance)
        bugs.forEach((bug) => {
          if (bug.etat === 'libre') {
            bug.dir = opposee(bug.dir)
            bug.decide = true
          }
        })
      }
    }

    // La locomotive (les demi-tours et virages rattrapés sont gérés dès l'appui, voir demanderDirection)
    const avant = loco.dir
    avancer(loco, vitesseLoco() * dt, choisirLoco)
    if (loco.dir !== AUCUNE || avant !== AUCUNE) loco.anim += dt * 10
    if (loco.dir !== AUCUNE) {
      loco.vapeur -= dt
      if (loco.vapeur <= 0) {
        loco.vapeur = 0.14
        souffleVapeur()
      }
    }
    composter()

    // Les bugs
    for (const bug of bugs) {
      bug.anim += dt * 8
      if (bug.etat === 'libre' || bug.etat === 'yeux') {
        avancer(bug, vitesseBug(bug) * dt, choisirBug)
        if (bug.etat === 'yeux' && Math.abs(bug.x - SORTIE.x) < 0.05 && Math.abs(bug.y - SORTIE.y) < 0.05) {
          Object.assign(bug, { x: SORTIE.x, y: SORTIE.y, etat: 'rentre' })
        }
      } else {
        bougerDansServeur(bug, dt)
      }
    }
    collisions()

    // Le bonus disparaît au bout d'un moment
    if (etat.bonus) {
      etat.bonus.reste -= dt
      if (etat.bonus.reste <= 0) etat.bonus = null
    }

    // Sirène de fond
    if (bugs.some((b) => b.etat === 'yeux' || b.etat === 'rentre')) sireneEnCours('yeux')
    else if (etat.peur > 0) sireneEnCours('peur')
    else sireneEnCours('normal', etat.restants < 30 ? 2 : etat.restants < etat.total / 2 ? 1 : 0)
  }

  function composter() {
    const cx = Math.round(loco.x)
    const cy = Math.round(loco.y)
    if (Math.abs(loco.x - cx) > 0.35 || Math.abs(loco.y - cy) > 0.35) return
    if (cx < 0 || cx >= LARGEUR) return
    const k = cy * LARGEUR + cx
    const contenu = etat.billets[k]
    if (contenu) {
      etat.billets[k] = 0
      etat.restants--
      etat.manges++
      if (contenu === 1) {
        ajouterPoints(10)
        sons.billet()
        etincelles(cx, cy, '#efe6d3', 4, 30)
      } else {
        ajouterPoints(50)
        sons.wifi()
        wifiCapte(cx, cy)
      }
      // Les objets du musée apparaissent au départ après 70 et 170 billets
      if (etat.manges === 70 || etat.manges === 170) {
        const rang = Math.min(etat.niveau - 1, NOMS_BONUS.length - 1)
        etat.bonus = { nom: NOMS_BONUS[(etat.niveau - 1) % NOMS_BONUS.length], points: POINTS_BONUS[rang], reste: 9 }
      }
      if (etat.restants === 0) {
        etat.phase = 'gagne'
        etat.chrono = 0
        arreterSirene()
        sons.gagne()
        hud()
      }
    }
    if (etat.bonus && Math.abs(loco.x - DEPART.x) < 0.5 && Math.abs(loco.y - DEPART.y) < 0.5) {
      ajouterPoints(etat.bonus.points)
      texteFlottant(DEPART.x, DEPART.y, String(etat.bonus.points), '#f2b33d')
      etincelles(DEPART.x, DEPART.y, '#f2b33d', 18, 70)
      sons.bonus()
      etat.bonus = null
    }
  }

  function wifiCapte(cx, cy) {
    const duree = Math.max(1, 7 - (etat.niveau - 1) * 0.8)
    etat.peur = duree
    etat.combo = 0
    etat.flash = 0.6
    particules.push({ type: 'onde', x: cx, y: cy, vie: 0.7, max: 0.7 })
    for (const bug of bugs) {
      if (bug.etat === 'yeux' || bug.etat === 'rentre') continue
      bug.effraye = true
      if (bug.etat === 'libre') {
        bug.dir = opposee(bug.dir)
        bug.decide = true
      }
    }
  }

  function collisions() {
    for (const bug of bugs) {
      if (bug.etat !== 'libre') continue
      const dx = Math.abs(bug.x - loco.x)
      const dy = Math.abs(bug.y - loco.y)
      if (Math.min(dx, LARGEUR - dx) > 0.6 || dy > 0.6) continue
      if (bug.effraye) {
        // Bug patché : renvoyé au serveur
        const points = 200 * 2 ** etat.combo
        etat.combo = Math.min(etat.combo + 1, 3)
        ajouterPoints(points)
        texteFlottant(bug.x, bug.y, String(points), '#5ad1ff')
        etincelles(bug.x, bug.y, bug.def.b, 22, 90)
        sons.bug(etat.combo)
        secouer(0.35)
        bug.etat = 'yeux'
        bug.effraye = false
        bug.decide = false
        etat.gel = 0.45
      } else {
        perdreVie()
        return
      }
    }
  }

  function perdreVie() {
    etat.vies--
    etat.phase = 'mort'
    etat.chrono = 0
    arreterSirene()
    sons.mort()
    secouer(1)
    explosionLoco()
    textes.push({ x: loco.x, y: loco.y - 1.2, texte: 'ERR_CONNECTION_RESET', couleur: '#e0603f', vie: 1.8, max: 1.8, petit: true })
    hud()
  }

  function ajouterPoints(points) {
    etat.score += points
    if (!etat.vieBonus && etat.score >= 10000) {
      etat.vieBonus = true
      etat.vies++
      sons.vie()
      texteFlottant(loco.x, loco.y - 1, '+1 VIE', '#3f9a6f')
    }
    if (etat.score > etat.record) {
      etat.record = etat.score
      ecrireRecord(etat.record)
    }
    hud()
  }

  // ------------------------------------------------------------------
  // Effets : vapeur, étincelles, ondes, textes flottants, secousses
  // ------------------------------------------------------------------
  function souffleVapeur() {
    if (reduireAnimations()) return
    // La cheminée est à l'avant de la loco : on souffle un peu en arrière et vers le haut
    const r = loco.regard
    particules.push({
      type: 'vapeur',
      x: loco.x + r.x * 0.25 + (r.y !== 0 ? 0.2 : 0),
      y: loco.y - 0.45 + r.y * 0.1,
      vx: -r.x * 0.6 + (Math.random() - 0.5) * 0.4,
      vy: -0.9 - Math.random() * 0.4,
      vie: 0.8,
      max: 0.8,
    })
  }

  function etincelles(cx, cy, couleur, nombre, force) {
    if (reduireAnimations()) nombre = Math.min(nombre, 3)
    for (let i = 0; i < nombre; i++) {
      const angle = Math.random() * Math.PI * 2
      const v = (0.4 + Math.random()) * force / T
      particules.push({ type: 'point', x: cx, y: cy, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, vie: 0.4 + Math.random() * 0.4, max: 0.8, couleur })
    }
  }

  function explosionLoco() {
    // La loco se désagrège en ses propres pixels
    const cadre = atlas.cadres['loco-1']
    const pixels = atlas.image.getContext('2d').getImageData(cadre.x, cadre.y, cadre.w, cadre.h).data
    const pas = reduireAnimations() ? 4 : 1
    for (let j = 0; j < cadre.h; j += pas) {
      for (let i = 0; i < cadre.w; i += pas) {
        const k = (j * cadre.w + i) * 4
        if (pixels[k + 3] < 10) continue
        const ox = (i - cadre.w / 2) / T
        const oy = (j - cadre.h / 2) / T
        const angle = Math.atan2(oy, ox) + (Math.random() - 0.5)
        const v = 1.5 + Math.random() * 4
        particules.push({
          type: 'point', x: loco.x + ox, y: loco.y + oy, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 2,
          gravite: 9, vie: 1.2 + Math.random() * 0.6, max: 1.8, couleur: `rgb(${pixels[k]},${pixels[k + 1]},${pixels[k + 2]})`,
        })
      }
    }
  }

  function texteFlottant(x, y, texte, couleur) {
    textes.push({ x, y, texte, couleur, vie: 1, max: 1 })
  }

  function secouer(force) {
    if (!reduireAnimations()) etat.secousse = Math.max(etat.secousse, force)
  }

  function mettreAJourEffets(dt) {
    for (let i = particules.length - 1; i >= 0; i--) {
      const p = particules[i]
      p.vie -= dt
      if (p.vie <= 0) {
        particules.splice(i, 1)
        continue
      }
      if (p.vx !== undefined) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        if (p.gravite) p.vy += p.gravite * dt
        if (p.type === 'vapeur') p.vx *= 0.96
      }
    }
    for (let i = textes.length - 1; i >= 0; i--) {
      const t = textes[i]
      t.vie -= dt
      t.y -= dt * 0.8
      if (t.vie <= 0) textes.splice(i, 1)
    }
  }

  // ------------------------------------------------------------------
  // Dessin
  // ------------------------------------------------------------------
  function redimensionner() {
    const parent = canvas.parentElement
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const largeurDispo = parent.clientWidth
    const hauteurDispo = parent.clientHeight
    const e = Math.max(0.5, Math.min(largeurDispo / L_LOGIQUE, hauteurDispo / H_LOGIQUE))
    canvas.style.width = `${Math.floor(L_LOGIQUE * e)}px`
    canvas.style.height = `${Math.floor(H_LOGIQUE * e)}px`
    echelle = e * dpr
    canvas.width = Math.floor(L_LOGIQUE * echelle)
    canvas.height = Math.floor(H_LOGIQUE * echelle)
    dessinerDecor()
  }

  // Le décor : ballast, voies ferrées dans les couloirs, murs façon quais lumineux
  function dessinerDecor() {
    calqueDecor.width = canvas.width
    calqueDecor.height = canvas.height
    const c = calqueDecor.getContext('2d')
    c.setTransform(echelle, 0, 0, echelle, 0, 0)
    c.fillStyle = '#0d110f'
    c.fillRect(0, 0, L_LOGIQUE, H_LOGIQUE)

    // Les rails : deux fils et des traverses le long de chaque couloir
    c.save()
    c.translate(0, BANDEAU)
    for (let y = 0; y < HAUTEUR; y++) {
      for (let x = 0; x < LARGEUR; x++) {
        if (!estLibre(x, y)) continue
        const cx = x * T + T / 2
        const cy = y * T + T / 2
        if (estLibre(x + 1, y) || x === LARGEUR - 1) dessinerVoie(c, cx, cy, cx + T, cy)
        if (estLibre(x, y + 1)) dessinerVoie(c, cx, cy, cx, cy + T)
      }
    }

    // Les murs : bloc vert sombre + double liseré ambre lumineux
    const mur = (x, y) => y >= 0 && y < HAUTEUR && x >= 0 && x < LARGEUR && PLAN[y][x] === '#'
    c.fillStyle = '#12261d'
    for (let y = 0; y < HAUTEUR; y++) {
      for (let x = 0; x < LARGEUR; x++) {
        if (mur(x, y)) c.fillRect(x * T, y * T, T, T)
      }
    }
    // Hors du plan : mur, sauf au bout du tunnel (ligne 7)
    const plein = (x, y) => {
      if (y < 0 || y >= HAUTEUR) return true
      if (x < 0 || x >= LARGEUR) return y !== 7
      return PLAN[y][x] === '#'
    }
    // Un liseré par côté de mur qui donne sur une voie, décalé de d vers l'intérieur du mur.
    // Les bouts sont raccourcis (angle saillant) ou rallongés (angle rentrant) pour des coins nets.
    const tracer = (d, couleur, epaisseur, flou) => {
      c.save()
      c.strokeStyle = couleur
      c.lineWidth = epaisseur
      c.lineCap = 'butt'
      c.shadowColor = couleur
      c.shadowBlur = flou * echelle
      c.beginPath()
      for (let y = 0; y < HAUTEUR; y++) {
        for (let x = 0; x < LARGEUR; x++) {
          if (!mur(x, y)) continue
          for (const o of DIRECTIONS) {
            if (plein(x + o.x, y + o.y)) continue
            const u = { x: o.y !== 0 ? 1 : 0, y: o.x !== 0 ? 1 : 0 } // le long du côté
            const bout = (s) => {
              const cote = { x: x + u.x * s, y: y + u.y * s }
              if (!plein(cote.x, cote.y)) return T / 2 - d
              if (plein(cote.x + o.x, cote.y + o.y)) return T / 2 + d
              return T / 2
            }
            const cx = x * T + T / 2 + o.x * (T / 2 - d)
            const cy = y * T + T / 2 + o.y * (T / 2 - d)
            const a = bout(-1)
            const b = bout(1)
            c.moveTo(cx - u.x * a, cy - u.y * a)
            c.lineTo(cx + u.x * b, cy + u.y * b)
          }
        }
      }
      c.stroke()
      c.restore()
    }
    tracer(2.5, '#f2b33d', 1.4, 6)
    tracer(5, 'rgba(184, 67, 42, 0.8)', 0.8, 0)

    // La porte du serveur : barrière à rayures
    const px = PORTE.x * T
    const py = PORTE.y * T + T / 2
    c.fillStyle = '#f2b33d'
    c.fillRect(px - 4, py - 1.5, T + 8, 3)
    c.fillStyle = '#b8432a'
    for (let i = 0; i < 4; i++) c.fillRect(px - 4 + i * 6, py - 1.5, 3, 3)

    // Le serveur : baies clignotantes dessinées dans le mur
    c.fillStyle = '#0a0d0b'
    c.fillRect(8 * T, 9 * T, 5 * T, 2 * T)
    c.font = `700 5px "Space Mono", monospace`
    c.textAlign = 'center'
    c.fillStyle = 'rgba(242, 179, 61, 0.35)'
    c.fillText('SERVEUR', 10.5 * T, 11 * T - 3)
    c.restore()
  }

  function dessinerVoie(c, x1, y1, x2, y2) {
    const horizontal = y1 === y2
    c.strokeStyle = 'rgba(122, 92, 60, 0.32)' // traverses en bois
    c.lineWidth = 1.5
    c.beginPath()
    for (let t = 0; t < T; t += 4) {
      if (horizontal) {
        c.moveTo(x1 + t, y1 - 4)
        c.lineTo(x1 + t, y1 + 4)
      } else {
        c.moveTo(x1 - 4, y1 + t)
        c.lineTo(x1 + 4, y1 + t)
      }
    }
    c.stroke()
    c.strokeStyle = 'rgba(138, 149, 143, 0.28)' // rails en acier
    c.lineWidth = 0.8
    c.beginPath()
    for (const o of [-2.5, 2.5]) {
      if (horizontal) {
        c.moveTo(x1, y1 + o)
        c.lineTo(x2, y2 + o)
      } else {
        c.moveTo(x1 + o, y1)
        c.lineTo(x2 + o, y2)
      }
    }
    c.stroke()
  }

  function sprite(nom, x, y, options = {}) {
    const cadre = atlas.cadres[nom]
    if (!cadre) return
    const { rotation = 0, miroir = false, alpha = 1 } = options
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(Math.round(x), Math.round(y))
    if (rotation) ctx.rotate(rotation)
    if (miroir) ctx.scale(-1, 1)
    ctx.drawImage(atlas.image, cadre.x, cadre.y, cadre.w, cadre.h, -cadre.w / 2, -cadre.h / 2, cadre.w, cadre.h)
    ctx.restore()
  }

  // Dessine une entité, et son double de l'autre côté quand elle passe le tunnel
  function dessinerEntite(x, y, dessiner) {
    dessiner(x * T + T / 2, y * T + T / 2 + BANDEAU)
    if (x < 0.5) dessiner((x + LARGEUR) * T + T / 2, y * T + T / 2 + BANDEAU)
    if (x > LARGEUR - 1.5) dessiner((x - LARGEUR) * T + T / 2, y * T + T / 2 + BANDEAU)
  }

  function dessiner() {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = false
    // Secousse de l'écran
    let sx = 0
    let sy = 0
    if (etat.secousse > 0) {
      sx = (Math.random() - 0.5) * etat.secousse * 6 * echelle
      sy = (Math.random() - 0.5) * etat.secousse * 6 * echelle
    }
    ctx.fillStyle = '#0d110f'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // Fin de niveau : le décor clignote
    const clignote = etat.phase === 'gagne' && Math.floor(etat.chrono * 5) % 2 === 1
    ctx.globalAlpha = clignote ? 0.35 : 1
    ctx.drawImage(calqueDecor, sx, sy)
    ctx.globalAlpha = 1
    ctx.setTransform(echelle, 0, 0, echelle, sx, sy)
    ctx.imageSmoothingEnabled = false

    // Lumière du phare de la locomotive
    if (etat.phase === 'jeu' || etat.phase === 'pret') dessinerPhare()

    // Billets et Wi-Fi
    const g = etat.billets
    for (let y = 0; y < HAUTEUR; y++) {
      for (let x = 0; x < LARGEUR; x++) {
        const v = g[y * LARGEUR + x]
        if (!v) continue
        const px = x * T + T / 2
        const py = y * T + T / 2 + BANDEAU
        if (v === 1) sprite('billet', px, py)
        else {
          const phase = Math.floor(etat.temps * 4) % 2
          ctx.save()
          ctx.shadowColor = '#5ad1ff'
          ctx.shadowBlur = 8
          sprite(phase ? 'wifi-1' : 'wifi-2', px, py)
          ctx.restore()
        }
      }
    }

    // Objet bonus (clignote avant de disparaître)
    if (etat.bonus && (etat.bonus.reste > 2 || Math.floor(etat.temps * 8) % 2)) {
      const flotte = Math.sin(etat.temps * 4) * 1.5
      sprite(`bonus-${etat.bonus.nom}`, DEPART.x * T + T / 2, DEPART.y * T + T / 2 + BANDEAU + flotte)
    }

    // Vapeur derrière tout le monde
    for (const p of particules) {
      if (p.type !== 'vapeur') continue
      const t = 1 - p.vie / p.max
      sprite(`vapeur-${Math.min(2, Math.floor(t * 3))}`, p.x * T + T / 2, p.y * T + T / 2 + BANDEAU, { alpha: 0.7 * (1 - t) })
    }

    // Bugs
    if (etat.phase !== 'mort' || etat.chrono < 0.3) {
      for (const bug of bugs) dessinerEntite(bug.x, bug.y, (px, py) => dessinerBug(bug, px, py))
    }

    // Virage en attente : chevron sur le carrefour où il sera pris
    if (etat.phase === 'jeu') dessinerVirageAttendu()

    // Locomotive
    if (etat.phase !== 'mort') dessinerEntite(loco.x, loco.y, (px, py) => dessinerLoco(px, py))

    // Particules
    for (const p of particules) {
      if (p.type === 'point') {
        ctx.globalAlpha = Math.min(1, p.vie / p.max * 1.5)
        ctx.fillStyle = p.couleur
        ctx.fillRect(p.x * T + T / 2 - 0.5, p.y * T + T / 2 + BANDEAU - 0.5, 1.2, 1.2)
      } else if (p.type === 'onde') {
        const t = 1 - p.vie / p.max
        ctx.globalAlpha = 1 - t
        ctx.strokeStyle = '#5ad1ff'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(p.x * T + T / 2, p.y * T + T / 2 + BANDEAU, t * 160, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1

    // Textes flottants
    for (const t of textes) {
      ctx.globalAlpha = Math.min(1, t.vie / t.max * 2)
      ecrire(t.texte, t.x * T + T / 2, t.y * T + T / 2 + BANDEAU, t.petit ? 6 : 8, t.couleur)
    }
    ctx.globalAlpha = 1

    // Éclair blanc quand on capte le Wi-Fi
    if (etat.flash > 0 && !reduireAnimations()) {
      ctx.fillStyle = `rgba(90, 209, 255, ${etat.flash * 0.25})`
      ctx.fillRect(0, 0, L_LOGIQUE, H_LOGIQUE)
    }

    dessinerMessages()
  }

  function dessinerPhare() {
    const r = loco.regard
    const px = loco.x * T + T / 2
    const py = loco.y * T + T / 2 + BANDEAU
    const fx = px + r.x * 40
    const fy = py + r.y * 40
    const halo = ctx.createRadialGradient(px + r.x * 8, py + r.y * 8, 2, fx, fy, 44)
    halo.addColorStop(0, 'rgba(255, 217, 122, 0.22)')
    halo.addColorStop(1, 'rgba(255, 217, 122, 0)')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(fx, fy, 44, 0, Math.PI * 2)
    ctx.fill()
  }

  function dessinerVirageAttendu() {
    const c = carrefourPrevu()
    if (!c) return
    const px = c.x * T + T / 2 + c.d.x * 6
    const py = c.y * T + T / 2 + BANDEAU + c.d.y * 6
    const angle = Math.atan2(c.d.y, c.d.x)
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(angle)
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(etat.temps * 12)
    ctx.strokeStyle = '#ffd97a'
    ctx.shadowColor = '#f2b33d'
    ctx.shadowBlur = 6
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-2, -3.5)
    ctx.lineTo(1.5, 0)
    ctx.lineTo(-2, 3.5)
    ctx.stroke()
    ctx.restore()
  }

  function dessinerLoco(px, py) {
    const r = loco.regard
    const image = Math.floor(loco.anim) % 2 ? 'loco-2' : 'loco-1'
    // Dessinée tournée vers la droite : miroir pour la gauche, rotation pour haut et bas
    let rotation = 0
    let miroir = false
    if (r === GAUCHE) miroir = true
    else if (r === HAUT) rotation = -Math.PI / 2
    else if (r === BAS) rotation = Math.PI / 2
    // Petit cahot de roulement
    const cahot = loco.dir !== AUCUNE && etat.phase === 'jeu' ? (Math.floor(loco.anim * 2) % 2) * 0.6 : 0
    // Avant le départ, la loco clignote doucement
    const alpha = etat.phase === 'pret' ? 0.6 + 0.4 * Math.sin(etat.temps * 10) : 1
    sprite(image, px, py - cahot, { rotation, miroir, alpha })
  }

  function dessinerBug(bug, px, py) {
    const flotte = Math.sin(bug.anim * 0.8) * 0.8
    if (bug.etat === 'yeux' || bug.etat === 'rentre') {
      dessinerYeux(px, py, bug.dir)
      return
    }
    const image = Math.floor(bug.anim) % 2 ? '2' : '1'
    if (bug.effraye) {
      // Patché : bleu, puis clignote blanc quand le Wi-Fi s'épuise
      const finit = etat.peur < 2 && Math.floor(etat.temps * 6) % 2
      sprite(finit ? 'patch-2' : 'patch-1', px, py + flotte)
      return
    }
    ctx.save()
    ctx.shadowColor = bug.def.b
    ctx.shadowBlur = 6
    sprite(`bug${bug.i}-${image}`, px, py + flotte)
    ctx.restore()
    dessinerYeux(px, py + flotte, bug.dir)
    // Code HTTP au-dessus (petit, lisible de près)
    if (etat.phase === 'attente' || etat.phase === 'pret') {
      ecrire(bug.def.code, px, py - 11, 5, bug.def.b)
    }
  }

  function dessinerYeux(px, py, dir) {
    const x = Math.round(px)
    const y = Math.round(py)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x - 5, y - 3, 4, 4)
    ctx.fillRect(x + 1, y - 3, 4, 4)
    ctx.fillStyle = '#151a17'
    const ox = dir.x
    const oy = dir.y
    ctx.fillRect(x - 4 + ox, y - 2 + oy, 2, 2)
    ctx.fillRect(x + 2 + ox, y - 2 + oy, 2, 2)
  }

  function ecrire(texte, x, y, taille, couleur, police = 'Space Mono') {
    ctx.save()
    ctx.font = `700 ${taille}px "${police}", monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#0d110f'
    ctx.fillText(texte, x + 0.6, y + 0.6)
    ctx.fillStyle = couleur
    ctx.fillText(texte, x, y)
    ctx.restore()
  }

  function dessinerMessages() {
    const cx = L_LOGIQUE / 2
    const milieu = 7 * T + T / 2 + BANDEAU // la ligne du tunnel, au-dessus du serveur
    const bas = 16 * T + T / 2 + BANDEAU
    if (etat.phase === 'attente') {
      bandeau(cx, milieu, 'HORS LIGNE EXPRESS', '#f2b33d', 14)
      const pulse = 0.55 + 0.45 * Math.sin(etat.temps * 4)
      ctx.globalAlpha = pulse
      bandeau(cx, bas, tactile() ? 'TOUCHE L’ÉCRAN POUR PARTIR' : 'APPUIE SUR UNE TOUCHE', '#efe6d3', 8)
      ctx.globalAlpha = 1
    } else if (etat.phase === 'pret') {
      bandeau(cx, milieu, etat.niveau > 1 ? `VOIE ${etat.niveau}` : 'EN VOITURE !', '#f2b33d', 12)
    } else if (etat.phase === 'fin') {
      bandeau(cx, milieu, 'TERMINUS', '#e0603f', 14)
      const pulse = 0.55 + 0.45 * Math.sin(etat.temps * 4)
      ctx.globalAlpha = pulse
      bandeau(cx, bas, tactile() ? 'TOUCHE L’ÉCRAN POUR REJOUER' : 'ENTRÉE POUR REJOUER', '#efe6d3', 8)
      ctx.globalAlpha = 1
    } else if (etat.phase === 'gagne' && etat.chrono > 0.6) {
      bandeau(cx, milieu, 'RÉSEAU NETTOYÉ !', '#3f9a6f', 12)
    }
    if (etat.pause) {
      ctx.fillStyle = 'rgba(13, 17, 15, 0.6)'
      ctx.fillRect(0, 0, L_LOGIQUE, H_LOGIQUE)
      bandeau(cx, milieu, 'PAUSE', '#f2b33d', 14)
    }
  }

  // Un panneau de gare : fond sombre, texte en police d'affiche
  function bandeau(x, y, texte, couleur, taille) {
    ctx.save()
    ctx.font = `800 ${taille}px "Big Shoulders Display", sans-serif`
    const largeur = ctx.measureText(texte).width + 16
    ctx.fillStyle = 'rgba(13, 17, 15, 0.92)'
    ctx.fillRect(x - largeur / 2, y - taille * 0.75, largeur, taille * 1.5)
    ctx.fillStyle = couleur
    ctx.fillRect(x - largeur / 2, y + taille * 0.75 - 1, largeur, 1)
    ctx.fillRect(x - largeur / 2, y - taille * 0.75, largeur, 1)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = couleur
    ctx.shadowBlur = 8
    ctx.fillText(texte, x, y + 1)
    ctx.restore()
  }

  const tactile = () => window.matchMedia?.('(pointer: coarse)').matches

  // ------------------------------------------------------------------
  // Boucle et commandes
  // ------------------------------------------------------------------
  let idImage = 0
  let dernier = 0
  let actif = true

  function boucle(t) {
    if (!actif) return
    idImage = requestAnimationFrame(boucle)
    const dt = Math.min(0.05, dernier ? (t - dernier) / 1000 : 0) // pas plus de 50 ms (onglet en veille…)
    dernier = t
    lireManette()
    if (!etat.pause) mettreAJour(dt)
    dessiner()
  }

  // Manette de jeu (croix ou stick gauche), si branchée
  let boutonManette = false
  function lireManette() {
    const manettes = navigator.getGamepads?.() || []
    for (const m of manettes) {
      if (!m) continue
      const [ax = 0, ay = 0] = m.axes
      const b = (i) => m.buttons[i]?.pressed
      if (b(12) || ay < -0.5) direction('haut')
      else if (b(13) || ay > 0.5) direction('bas')
      else if (b(14) || ax < -0.5) direction('gauche')
      else if (b(15) || ax > 0.5) direction('droite')
      const appui = b(0) || b(9)
      if (appui && !boutonManette) action()
      boutonManette = appui
      break
    }
  }

  /** Change de direction : 'haut' | 'bas' | 'gauche' | 'droite'. Lance la partie si elle attend. */
  function direction(nom) {
    const d = NOMS_DIRECTIONS[nom]
    if (!d) return
    if (etat.phase === 'attente' || etat.phase === 'fin') {
      action()
      return
    }
    demanderDirection(d)
  }

  /** Touche « action » (Entrée, espace, toucher) : démarre ou relance la partie. */
  function action() {
    activerSon()
    if (etat.phase === 'attente' || etat.phase === 'fin') {
      etat.phase = 'pret'
      etat.chrono = 0
      nouvellePartie()
      sons.depart()
    } else if (etat.pause) {
      basculerPause()
    }
  }

  function basculerPause(force) {
    if (etat.phase === 'attente' || etat.phase === 'fin') return
    etat.pause = force ?? !etat.pause
    if (etat.pause) arreterSirene()
    hud()
  }

  function quandOngletCache() {
    if (document.hidden) {
      basculerPause(true)
      suspendreSon()
    }
  }

  // Démarrage immédiat : la scène est affichée dès la première image
  nouveauNiveau()
  redimensionner()
  dessiner()
  idImage = requestAnimationFrame(boucle)
  const observateur = new ResizeObserver(() => redimensionner())
  observateur.observe(canvas.parentElement)
  document.addEventListener('visibilitychange', quandOngletCache)
  // Les polices du site arrivent parfois une fraction de seconde après : on redessine le décor
  document.fonts?.ready.then(() => actif && dessinerDecor())

  return {
    direction,
    action,
    basculerPause,
    get etat() {
      return { ...etat }
    },
    // Pour les tests (console ou Playwright) : position, direction et virages en attente
    get loco() {
      return { x: loco.x, y: loco.y, dir: Object.keys(NOMS_DIRECTIONS).find((n) => NOMS_DIRECTIONS[n] === loco.dir) || 'arret', file: loco.file.length }
    },
    detruire() {
      actif = false
      cancelAnimationFrame(idImage)
      observateur.disconnect()
      document.removeEventListener('visibilitychange', quandOngletCache)
      arreterSirene()
    },
  }
}
