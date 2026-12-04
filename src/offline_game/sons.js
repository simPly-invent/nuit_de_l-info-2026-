// ------------------------------------------------------------------
// sons.js : bruitages synthétisés en direct (Web Audio), aucun fichier audio.
// Le navigateur n'autorise le son qu'après un geste de l'utilisateur :
// activer() est appelé à la première touche / au premier toucher.
// ------------------------------------------------------------------

let ctx = null
let maitre = null
let sirene = null
let muet = lireMuet()

function lireMuet() {
  try {
    return localStorage.getItem('jeu-hors-ligne-muet') === '1'
  } catch {
    return false
  }
}

export function estMuet() {
  return muet
}

export function basculerMuet() {
  muet = !muet
  try {
    localStorage.setItem('jeu-hors-ligne-muet', muet ? '1' : '0')
  } catch {
    /* navigation privée : tant pis */
  }
  if (maitre) maitre.gain.setTargetAtTime(muet ? 0 : 0.5, ctx.currentTime, 0.02)
  return muet
}

export function activer() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume()
    return
  }
  const Contexte = window.AudioContext || window.webkitAudioContext
  if (!Contexte) return
  ctx = new Contexte()
  maitre = ctx.createGain()
  maitre.gain.value = muet ? 0 : 0.5
  maitre.connect(ctx.destination)
}

export function suspendre() {
  if (ctx && ctx.state === 'running') ctx.suspend()
  arreterSirene()
}

// Une note : forme d'onde, fréquence de départ → d'arrivée, durée, volume, décalage
function note(type, f1, f2, duree, volume = 0.15, delai = 0) {
  if (!ctx) return
  const t = ctx.currentTime + delai
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f1, t)
  if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(f2, t + duree)
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duree)
  osc.connect(gain).connect(maitre)
  osc.start(t)
  osc.stop(t + duree + 0.02)
}

// Coup de sifflet de locomotive : deux sinus désaccordés avec vibrato
function sifflet(delai, duree) {
  if (!ctx) return
  const t = ctx.currentTime + delai
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.12, t + 0.04)
  gain.gain.setValueAtTime(0.12, t + duree - 0.06)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duree)
  gain.connect(maitre)
  const vibrato = ctx.createOscillator()
  const profondeur = ctx.createGain()
  vibrato.frequency.value = 7
  profondeur.gain.value = 9
  vibrato.connect(profondeur)
  for (const f of [880, 1108, 1320]) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = f
    profondeur.connect(osc.frequency)
    osc.connect(gain)
    osc.start(t)
    osc.stop(t + duree + 0.02)
  }
  vibrato.start(t)
  vibrato.stop(t + duree + 0.02)
}

let alterne = false
export const sons = {
  // « tchac » du composteur, en alternant deux hauteurs
  billet() {
    alterne = !alterne
    note('square', alterne ? 520 : 390, alterne ? 480 : 360, 0.055, 0.06)
  },
  wifi() {
    ;[523, 659, 784, 1046].forEach((f, i) => note('triangle', f, f, 0.09, 0.12, i * 0.05))
  },
  bug(rang) {
    note('sawtooth', 200 + rang * 80, 1400 + rang * 200, 0.32, 0.08)
  },
  bonus() {
    note('square', 988, 988, 0.08, 0.08)
    note('square', 1318, 1318, 0.25, 0.08, 0.08)
  },
  vie() {
    ;[784, 988, 1175, 1568].forEach((f, i) => note('square', f, f, 0.1, 0.07, i * 0.1))
  },
  mort() {
    note('square', 880, 110, 1.1, 0.1)
    note('sawtooth', 440, 55, 1.2, 0.05, 0.1)
  },
  // Départ : « tchou-tchou ! » puis trois notes montantes
  depart() {
    sifflet(0, 0.35)
    sifflet(0.45, 0.6)
    ;[392, 523, 659].forEach((f, i) => note('square', f, f, 0.12, 0.05, 1.15 + i * 0.13))
  },
  gagne() {
    sifflet(0, 0.8)
    ;[523, 659, 784, 1046, 784, 1046].forEach((f, i) => note('triangle', f, f, 0.12, 0.1, 0.2 + i * 0.11))
  },
  fin() {
    ;[392, 330, 262, 196].forEach((f, i) => note('triangle', f, f * 0.98, 0.3, 0.12, i * 0.28))
  },
}

// --- Sirène de fond : grave et discrète, plus pressante quand les bugs ont peur ---
export function sireneEnCours(mode, intensite = 0) {
  if (!ctx || muet) return arreterSirene()
  if (!sirene) {
    const osc = ctx.createOscillator()
    const lfo = ctx.createOscillator()
    const profondeur = ctx.createGain()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    lfo.connect(profondeur).connect(osc.frequency)
    osc.connect(gain).connect(maitre)
    gain.gain.value = 0
    osc.start()
    lfo.start()
    sirene = { osc, lfo, profondeur, gain, mode: null }
  }
  if (sirene.mode === mode && sirene.intensite === intensite) return
  sirene.mode = mode
  sirene.intensite = intensite
  const t = ctx.currentTime
  if (mode === 'peur') {
    sirene.osc.frequency.setTargetAtTime(330, t, 0.05)
    sirene.lfo.frequency.setTargetAtTime(9, t, 0.05)
    sirene.profondeur.gain.setTargetAtTime(80, t, 0.05)
    sirene.gain.gain.setTargetAtTime(0.035, t, 0.05)
  } else if (mode === 'yeux') {
    sirene.osc.frequency.setTargetAtTime(900, t, 0.05)
    sirene.lfo.frequency.setTargetAtTime(14, t, 0.05)
    sirene.profondeur.gain.setTargetAtTime(200, t, 0.05)
    sirene.gain.gain.setTargetAtTime(0.03, t, 0.05)
  } else {
    sirene.osc.frequency.setTargetAtTime(170 + intensite * 60, t, 0.1)
    sirene.lfo.frequency.setTargetAtTime(2.2 + intensite * 2, t, 0.1)
    sirene.profondeur.gain.setTargetAtTime(30, t, 0.1)
    sirene.gain.gain.setTargetAtTime(0.022, t, 0.1)
  }
}

export function arreterSirene() {
  if (!sirene) return
  const s = sirene
  sirene = null
  s.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
  setTimeout(() => {
    s.osc.stop()
    s.lfo.stop()
  }, 200)
}
