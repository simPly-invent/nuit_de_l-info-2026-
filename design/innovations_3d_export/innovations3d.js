// Modèles 3D des innovations, construits en code (three.js) : pas de fichier .glb à télécharger.
// creerInnovation(nom) reconnaît l'innovation à son nom (mots-clés) et renvoie un THREE.Group,
// posé sur y = 0 (le dessus du socle), d'environ 1 m de haut. null si le nom n'est pas reconnu.
// group.userData.anime(t) : petite animation à appeler à chaque image (t en secondes).

import * as THREE from 'three'

// --- Outils ---

const mat = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...options })
const metal = (color = '#b8c0c8', options = {}) => mat(color, { metalness: 0.85, roughness: 0.3, ...options })
const lumineux = (color, intensite = 1.6, options = {}) => mat(color, { emissive: color, emissiveIntensity: intensite, ...options })
const verre = (color = '#cfeeff', opacity = 0.3, options = {}) =>
  mat(color, { transparent: true, opacity, roughness: 0.05, metalness: 0, depthWrite: false, ...options })

function piece(parent, geometrie, materiau, position = [0, 0, 0], rotation = [0, 0, 0], echelle = null) {
  const mesh = new THREE.Mesh(geometrie, materiau)
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  if (echelle !== null) mesh.scale.set(...(Array.isArray(echelle) ? echelle : [echelle, echelle, echelle]))
  parent.add(mesh)
  return mesh
}

const HAUT = new THREE.Vector3(0, 1, 0)

// Un cylindre tendu entre deux points (os, tige, câble…)
function tige(parent, a, b, rayon, materiau) {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const direction = vb.clone().sub(va)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rayon, rayon, direction.length(), 10), materiau)
  mesh.position.copy(va).add(vb).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(HAUT, direction.normalize())
  parent.add(mesh)
  return mesh
}

function groupe(parent, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const g = new THREE.Group()
  g.position.set(...position)
  g.rotation.set(...rotation)
  parent.add(g)
  return g
}

// Nombres pseudo-aléatoires reproductibles (même modèle à chaque visite)
function hasard(graine) {
  let s = graine
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function tube(parent, points, rayon, materiau, segments = 64) {
  const courbe = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return piece(parent, new THREE.TubeGeometry(courbe, segments, rayon, 8, false), materiau)
}

// Ruban de sensibilisation (VIH : rouge, cancer du col de l'utérus : turquoise)
function ruban(parent, couleur, position, echelle = 1) {
  const g = groupe(parent, position)
  g.scale.setScalar(echelle)
  const points = [
    [-0.12, -0.22, 0.0],
    [-0.04, -0.08, 0.02],
    [0.07, 0.08, 0.01],
    [0.06, 0.2, -0.01],
    [0, 0.24, -0.02],
    [-0.06, 0.2, -0.01],
    [-0.07, 0.08, 0.01],
    [0.04, -0.08, -0.02],
    [0.12, -0.22, 0],
  ]
  tube(g, points, 0.028, mat(couleur, { roughness: 0.35 }), 80).scale.set(1, 1, 0.45)
  return g
}

// Seringue verticale (aiguille en bas) : group à incliner
function seringue(parent, couleurLiquide, position, rotation) {
  const g = groupe(parent, position, rotation)
  piece(g, new THREE.CylinderGeometry(0.045, 0.045, 0.36, 20, 1, true), verre('#eaf6ff', 0.35, { side: THREE.DoubleSide }), [0, 0.18, 0])
  piece(g, new THREE.CylinderGeometry(0.038, 0.038, 0.22, 20), lumineux(couleurLiquide, 0.4, { transparent: true, opacity: 0.85 }), [0, 0.12, 0])
  piece(g, new THREE.CylinderGeometry(0.04, 0.04, 0.025, 20), mat('#333'), [0, 0.245, 0])
  piece(g, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), mat('#eee'), [0, 0.36, 0])
  piece(g, new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), mat('#eee'), [0, 0.47, 0])
  piece(g, new THREE.BoxGeometry(0.16, 0.012, 0.05), mat('#eee'), [0, 0.36, 0])
  piece(g, new THREE.ConeGeometry(0.02, 0.04, 12), mat('#ddd'), [0, -0.02, 0], [Math.PI, 0, 0])
  piece(g, new THREE.CylinderGeometry(0.003, 0.003, 0.16, 6), metal('#ccc'), [0, -0.12, 0])
  return g
}

function fiole(parent, couleurLiquide, couleurBouchon, position, echelle = 1) {
  const g = groupe(parent, position)
  g.scale.setScalar(echelle)
  piece(g, new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20, 1, true), verre('#eaf6ff', 0.35, { side: THREE.DoubleSide }), [0, 0.08, 0])
  piece(g, new THREE.CylinderGeometry(0.052, 0.052, 0.1, 20), mat(couleurLiquide, { transparent: true, opacity: 0.85 }), [0, 0.05, 0])
  piece(g, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20), metal('#aaa'), [0, 0.175, 0])
  piece(g, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), mat(couleurBouchon), [0, 0.2, 0])
  return g
}

// --- Les innovations ---

const MODELES = {
  // Tokamak EAST, le « soleil artificiel » chinois : chambre torique ouverte, plasma violet
  soleil(g) {
    piece(g, new THREE.CylinderGeometry(0.1, 0.16, 0.3, 16), metal('#6b737b'), [0, 0.15, 0])
    const tore = groupe(g, [0, 0.55, 0])
    piece(tore, new THREE.TorusGeometry(0.3, 0.12, 20, 48, Math.PI * 1.5), metal('#9aa4ad', { side: THREE.DoubleSide }), [0, 0, 0], [Math.PI / 2, 0, 0])
    const plasma = piece(tore, new THREE.TorusGeometry(0.3, 0.07, 16, 48), lumineux('#ff6ad5', 2.2, { transparent: true, opacity: 0.9 }), [0, 0, 0], [Math.PI / 2, 0, 0])
    const bobine = metal('#c7792f')
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      piece(tore, new THREE.TorusGeometry(0.15, 0.018, 8, 24), bobine, [0.3 * Math.cos(a), 0, 0.3 * Math.sin(a)], [0, -a, 0])
    }
    piece(g, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), metal('#888'), [0, 0.55, 0])
    return (t) => {
      plasma.material.emissiveIntensity = 1.8 + Math.sin(t * 4) * 0.6
      plasma.rotation.z = t * 2
    }
  },

  // Détecteur de particules : collision au centre, traces qui partent dans tous les sens
  higgs(g) {
    piece(g, new THREE.BoxGeometry(0.5, 0.08, 0.3), metal('#55606a'), [0, 0.04, 0])
    const det = groupe(g, [0, 0.5, 0])
    piece(det, new THREE.TorusGeometry(0.36, 0.07, 12, 40), mat('#c23b30', { metalness: 0.5 }))
    piece(det, new THREE.TorusGeometry(0.27, 0.025, 8, 40), metal('#8a96a3'))
    piece(det, new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), metal('#999'), [0, -0.42, 0])
    const coeur = piece(det, new THREE.SphereGeometry(0.05, 16, 16), lumineux('#fff3a0', 3))
    const r = hasard(12)
    const couleurs = ['#ffd23f', '#5cf28f', '#ffa23f', '#6bd6ff']
    const traces = groupe(det)
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2
      const l = 0.12 + r() * 0.14
      const z = (r() - 0.5) * 0.15
      tige(traces, [0, 0, 0], [Math.cos(a) * l, Math.sin(a) * l, z], 0.005, lumineux(couleurs[i % 4], 2))
    }
    // Les deux photons du Higgs (H → γγ), en rouge
    tige(traces, [0, 0, 0], [0.3, 0.12, 0], 0.01, lumineux('#ff3030', 3))
    tige(traces, [0, 0, 0], [-0.3, -0.12, 0], 0.01, lumineux('#ff3030', 3))
    return (t) => {
      const s = 0.6 + 0.4 * Math.abs(Math.sin(t * 1.5))
      traces.scale.setScalar(s)
      coeur.scale.setScalar(0.8 + 0.6 * (1 - s))
    }
  },

  // Bison d'Europe sur un carré d'herbe
  bison(g) {
    piece(g, new THREE.CylinderGeometry(0.42, 0.44, 0.04, 32), mat('#5d8a3a'), [0, 0.02, 0])
    const b = groupe(g, [-0.05, 0.04, 0])
    const brun = mat('#5a3b22', { roughness: 0.9 })
    const fonce = mat('#352114', { roughness: 0.95 })
    piece(b, new THREE.BoxGeometry(0.55, 0.26, 0.26), brun, [0, 0.42, 0])
    piece(b, new THREE.SphereGeometry(0.2, 20, 16), fonce, [0.17, 0.5, 0], [0, 0, 0], [1.1, 1, 0.75])
    piece(b, new THREE.SphereGeometry(0.15, 20, 16), brun, [-0.2, 0.43, 0], [0, 0, 0], [1.1, 0.95, 0.9])
    piece(b, new THREE.BoxGeometry(0.15, 0.19, 0.17), fonce, [0.38, 0.36, 0], [0, 0, -0.35])
    piece(b, new THREE.BoxGeometry(0.07, 0.12, 0.08), fonce, [0.43, 0.24, 0])
    for (const z of [-0.07, 0.07]) {
      tige(b, [0.38, 0.44, z], [0.4, 0.5, z * 2.2], 0.015, mat('#e8dcc0'))
      piece(b, new THREE.SphereGeometry(0.018, 8, 8), mat('#111'), [0.45, 0.38, z * 0.9])
    }
    for (const [x, z] of [[0.17, 0.08], [0.17, -0.08], [-0.2, 0.08], [-0.2, -0.08]]) {
      tige(b, [x, 0.32, z], [x, 0, z], 0.035, fonce)
    }
    tige(b, [-0.27, 0.48, 0], [-0.33, 0.28, 0], 0.012, fonce)
  },

  // Exosquelette du coup d'envoi de la Coupe du monde 2014 : jambe qui frappe le ballon
  exosquelette(g) {
    const peau = mat('#c99a74')
    const maillot = mat('#f2d43d')
    const exo = metal('#d9dde2')
    const articulation = mat('#222')
    piece(g, new THREE.CylinderGeometry(0.35, 0.35, 0.03, 32), mat('#3f8a3a'), [0, 0.015, 0])
    // jambe d'appui (z +) et jambe qui frappe (z -)
    const jambes = [
      [[0, 0.5, 0.07], [0, 0.27, 0.07], [0, 0.05, 0.07]],
      [[0, 0.5, -0.07], [0.12, 0.29, -0.07], [0.21, 0.09, -0.07]],
    ]
    for (const [hanche, genou, pied] of jambes) {
      tige(g, hanche, genou, 0.035, mat('#1f3e8c'))
      tige(g, genou, pied, 0.03, peau)
      tige(g, hanche.map((v, i) => v + (i === 2 ? Math.sign(v) * 0.04 : 0)), genou.map((v, i) => v + (i === 2 ? Math.sign(v) * 0.04 : 0)), 0.012, exo)
      tige(g, genou.map((v, i) => v + (i === 2 ? Math.sign(v) * 0.04 : 0)), pied.map((v, i) => v + (i === 2 ? Math.sign(v) * 0.04 : 0)), 0.012, exo)
      piece(g, new THREE.SphereGeometry(0.03, 12, 12), articulation, genou.map((v, i) => v + (i === 2 ? Math.sign(v) * 0.04 : 0)))
      piece(g, new THREE.BoxGeometry(0.12, 0.025, 0.06), exo, [pied[0] + 0.03, pied[1] - 0.02, pied[2]])
    }
    piece(g, new THREE.TorusGeometry(0.11, 0.02, 8, 24), exo, [0, 0.52, 0], [Math.PI / 2, 0, 0])
    piece(g, new THREE.BoxGeometry(0.16, 0.3, 0.24), maillot, [0, 0.68, 0])
    piece(g, new THREE.BoxGeometry(0.08, 0.26, 0.2), exo, [-0.12, 0.68, 0])
    for (const z of [-0.15, 0.15]) tige(g, [0, 0.8, z], [0.06, 0.56, z * 1.15], 0.025, peau)
    piece(g, new THREE.SphereGeometry(0.075, 16, 16), peau, [0, 0.92, 0])
    // casque EEG (commande par la pensée)
    piece(g, new THREE.SphereGeometry(0.08, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#333'), [0, 0.93, 0])
    const ballon = piece(g, new THREE.IcosahedronGeometry(0.065, 1), mat('#fafafa', { flatShading: true }), [0.31, 0.08, -0.07])
    piece(ballon, new THREE.IcosahedronGeometry(0.067, 0), mat('#111', { wireframe: true }))
    return (t) => {
      ballon.position.x = 0.31 + Math.max(0, Math.sin(t * 1.6)) * 0.12
      ballon.rotation.z = -t * 3
    }
  },

  // Première image d'un trou noir (M87*) : anneau orange, ombre noire au centre
  troucnoir(g) {
    piece(g, new THREE.CylinderGeometry(0.03, 0.12, 0.25, 12), metal('#555'), [0, 0.12, 0])
    const c = groupe(g, [0, 0.58, 0])
    piece(c, new THREE.SphereGeometry(0.19, 32, 32), mat('#000', { roughness: 1 }))
    piece(c, new THREE.TorusGeometry(0.26, 0.07, 20, 64), lumineux('#ff7a1a', 1.6))
    const eclat = piece(c, new THREE.TorusGeometry(0.26, 0.075, 20, 64, Math.PI * 0.8), lumineux('#ffd27a', 2.6), [0, 0, 0.005], [0, 0, Math.PI * 1.1])
    const disque = piece(
      c,
      new THREE.RingGeometry(0.3, 0.42, 64),
      lumineux('#ff9a3c', 1, { transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
      [0, 0, 0],
      [1.25, 0, 0],
    )
    return (t) => {
      disque.rotation.z = t * 0.8
      eclat.material.emissiveIntensity = 2.2 + Math.sin(t * 2) * 0.6
    }
  },

  // Feuille de graphène : réseau d'atomes de carbone en nid d'abeille
  graphene(g) {
    piece(g, new THREE.CylinderGeometry(0.02, 0.1, 0.2, 12), metal('#666'), [0, 0.1, 0])
    const feuille = groupe(g, [0, 0.55, 0], [-0.25, 0, 0])
    const a = 0.075
    const a1 = [a * Math.sqrt(3), 0]
    const a2 = [(a * Math.sqrt(3)) / 2, a * 1.5]
    const atomes = []
    for (let i = -8; i <= 8; i++) {
      for (let j = -8; j <= 8; j++) {
        const x = i * a1[0] + j * a2[0]
        const y = i * a1[1] + j * a2[1]
        for (const [px, py] of [[x, y], [x, y + a]]) if (Math.hypot(px, py) < 0.36) atomes.push([px, py, 0])
      }
    }
    const carbone = mat('#3a3d42', { metalness: 0.6, roughness: 0.3 })
    const liaison = lumineux('#7fd8ff', 0.6)
    const sphere = new THREE.SphereGeometry(0.02, 10, 10)
    for (const p of atomes) piece(feuille, sphere, carbone, p)
    for (let i = 0; i < atomes.length; i++) {
      for (let j = i + 1; j < atomes.length; j++) {
        const d = Math.hypot(atomes[i][0] - atomes[j][0], atomes[i][1] - atomes[j][1])
        if (d < a * 1.05) tige(feuille, atomes[i], atomes[j], 0.006, liaison)
      }
    }
    return (t) => {
      feuille.rotation.x = -0.25 + Math.sin(t * 0.8) * 0.15
    }
  },

  // Xénobot en forme de Pac-Man qui rassemble des cellules pour se répliquer
  cellule(g) {
    piece(g, new THREE.CylinderGeometry(0.33, 0.33, 0.03, 32), verre('#d8f4ff', 0.5, { depthWrite: true }), [0, 0.015, 0])
    const bot = groupe(g, [-0.05, 0.32, 0])
    const chair = mat('#e39a7c', { roughness: 0.7, side: THREE.DoubleSide })
    piece(bot, new THREE.SphereGeometry(0.22, 40, 28, 0.45, Math.PI * 2 - 0.9), chair, [0, 0, 0], [-Math.PI / 2, 0, -Math.PI / 2])
    const r = hasard(7)
    for (let i = 0; i < 40; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()
      if (v.x > 0.6) continue // pas sur la bouche
      piece(bot, new THREE.SphereGeometry(0.025, 8, 8), mat('#f0b49a', { roughness: 0.8 }), v.multiplyScalar(0.215).toArray())
    }
    const cellules = []
    for (let i = 0; i < 6; i++) {
      cellules.push(piece(g, new THREE.SphereGeometry(0.035, 12, 12), mat('#f6e8c8'), [0.3 + (i % 3) * 0.06, 0.05 + Math.floor(i / 3) * 0.05, (i % 2) * 0.06 - 0.03]))
    }
    return (t) => {
      const s = Math.sin(t * 3)
      bot.rotation.z = s * 0.06
      cellules.forEach((c, i) => {
        c.position.x = 0.32 + (i % 3) * 0.06 - ((t * 0.08 + i * 0.05) % 0.2)
      })
    }
  },

  // Vaccin contre le paludisme : seringue, fiole et moustique
  malaria(g) {
    piece(g, new THREE.BoxGeometry(0.6, 0.04, 0.35), mat('#e8eef2'), [0, 0.02, 0])
    seringue(g, '#ffd447', [-0.05, 0.12, 0], [0, 0, -1.2])
    fiole(g, '#ffd447', '#2f7d4f', [0.2, 0.04, 0.08])
    const vol = groupe(g, [0, 0.6, 0])
    const moustique = groupe(vol, [0.25, 0, 0])
    const noir = mat('#2b2622')
    piece(moustique, new THREE.SphereGeometry(0.04, 12, 12), noir, [0, 0, 0], [0, 0, 0], [1, 0.8, 0.8])
    piece(moustique, new THREE.SphereGeometry(0.03, 12, 12), mat('#4a3a2e'), [-0.09, -0.01, 0], [0, 0, 0], [2.4, 0.8, 0.8])
    piece(moustique, new THREE.SphereGeometry(0.022, 10, 10), noir, [0.05, 0, 0])
    tige(moustique, [0.06, 0, 0], [0.15, -0.04, 0], 0.003, noir)
    for (const z of [-1, 1]) for (const x of [-0.02, 0, 0.02]) tige(moustique, [x, -0.02, 0], [x * 3, -0.1, z * 0.08], 0.003, noir)
    const ailes = []
    for (const z of [-1, 1]) {
      const aile = groupe(moustique, [-0.01, 0.02, z * 0.02])
      piece(aile, new THREE.PlaneGeometry(0.14, 0.04), verre('#ddeeff', 0.5, { side: THREE.DoubleSide }), [-0.05, 0, z * 0.05], [Math.PI / 2, 0, z * 0.4])
      ailes.push(aile)
    }
    return (t) => {
      vol.rotation.y = -t * 1.1
      moustique.position.y = Math.sin(t * 3) * 0.04
      ailes.forEach((a, i) => (a.rotation.x = Math.sin(t * 60) * 0.5 * (i ? 1 : -1)))
    }
  },

  // Eau sur Mars : la planète rouge et l'atterrisseur Phoenix qui creuse la glace
  mars(g) {
    piece(g, new THREE.CylinderGeometry(0.06, 0.12, 0.15, 12), metal('#555'), [0, 0.075, 0])
    const planete = piece(g, new THREE.SphereGeometry(0.28, 40, 32), mat('#c1502e', { roughness: 0.95 }), [0, 0.43, 0])
    piece(planete, new THREE.SphereGeometry(0.283, 40, 10, 0, Math.PI * 2, 0, 0.45), mat('#f4f8ff', { roughness: 0.6 }))
    const r = hasard(3)
    for (let i = 0; i < 14; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.6, r() - 0.5).normalize().multiplyScalar(0.27)
      piece(planete, new THREE.SphereGeometry(0.03 + r() * 0.03, 10, 10), mat('#8f3a22', { roughness: 1 }), v.toArray(), [0, 0, 0], [1, 1, 0.3])
    }
    // Phoenix posé au pôle
    const lander = groupe(planete, [0, 0.28, 0])
    piece(lander, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), metal('#ddd'), [0, 0.04, 0])
    for (const s of [-1, 1]) piece(lander, new THREE.CylinderGeometry(0.06, 0.06, 0.005, 10), mat('#2a3a6a', { metalness: 0.6 }), [s * 0.1, 0.05, 0])
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2
      tige(lander, [0, 0.03, 0], [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], 0.005, metal())
    }
    tige(lander, [0.02, 0.05, 0], [0.04, 0.1, 0.04], 0.005, metal())
    piece(lander, new THREE.SphereGeometry(0.012, 8, 8), lumineux('#9fd7ff', 2), [0.05, 0.1, 0.05])
    return (t) => {
      planete.rotation.y = t * 0.3
    }
  },

  // Robot araignée « nécrobotique » : une araignée qui sert de pince
  araignee(g) {
    piece(g, new THREE.BoxGeometry(0.6, 0.03, 0.4), mat('#e9e4da'), [0, 0.015, 0])
    const a = groupe(g, [0, 0.3, 0])
    const chitine = mat('#3b2a1e', { roughness: 0.6 })
    piece(a, new THREE.SphereGeometry(0.11, 20, 16), chitine, [-0.12, 0, 0], [0, 0, 0], [1.3, 0.9, 1])
    piece(a, new THREE.SphereGeometry(0.07, 20, 16), chitine, [0.04, 0, 0])
    for (const z of [-0.025, 0.025]) piece(a, new THREE.SphereGeometry(0.012, 8, 8), lumineux('#ff3b3b', 1), [0.1, 0.02, z])
    // aiguille de seringue plantée dans le corps : c'est l'air injecté qui ouvre les pattes
    tige(a, [-0.2, 0.06, 0], [-0.35, 0.22, 0], 0.006, metal('#ccc'))
    piece(a, new THREE.CylinderGeometry(0.02, 0.02, 0.1, 10), verre('#eef', 0.5), [-0.39, 0.27, 0], [0, 0, 0.75])
    const pattes = []
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const patte = groupe(a, [0.04 - i * 0.01, 0, s * 0.05], [0, (i - 1.5) * 0.45 * s, 0])
        tige(patte, [0, 0, 0], [0, 0.12, s * 0.15], 0.01, chitine)
        tige(patte, [0, 0.12, s * 0.15], [0, -0.29, s * 0.25], 0.008, chitine)
        pattes.push([patte, s])
      }
    }
    // bille saisie entre les pattes avant
    const bille = piece(g, new THREE.SphereGeometry(0.04, 12, 12), mat('#3d7cc9'), [0.18, 0.04, 0])
    return (t) => {
      const ouvre = (Math.sin(t * 1.5) + 1) / 2
      pattes.forEach(([p, s]) => (p.rotation.x = -s * ouvre * 0.35))
      a.position.y = 0.3 + ouvre * 0.03
      bille.position.y = 0.04 + (1 - ouvre) * 0.0
    }
  },

  // Vaccin contre le papillomavirus (cancer du col de l'utérus) : seringue, fiole, ruban turquoise
  cervical(g) {
    piece(g, new THREE.BoxGeometry(0.6, 0.04, 0.35), mat('#e8eef2'), [0, 0.02, 0])
    seringue(g, '#7fd1c7', [-0.12, 0.12, 0.05], [0.2, 0, -1.25])
    fiole(g, '#d6f0ff', '#e05c8a', [0.18, 0.04, -0.08])
    const r = ruban(g, '#2bb3a6', [0.05, 0.55, 0], 1.3)
    return (t) => {
      r.position.y = 0.55 + Math.sin(t * 1.4) * 0.03
    }
  },

  // Vaccin oral contre la polio : flacon compte-gouttes, goutte qui tombe, virus vaincus
  polio(g) {
    piece(g, new THREE.BoxGeometry(0.6, 0.04, 0.35), mat('#e8eef2'), [0, 0.02, 0])
    const flacon = groupe(g, [-0.05, 0.04, 0])
    piece(flacon, new THREE.CylinderGeometry(0.08, 0.08, 0.22, 20), verre('#fff', 0.35, { depthWrite: true }), [0, 0.11, 0])
    piece(flacon, new THREE.CylinderGeometry(0.072, 0.072, 0.15, 20), mat('#ff6fa0', { transparent: true, opacity: 0.85 }), [0, 0.08, 0])
    piece(flacon, new THREE.CylinderGeometry(0.05, 0.08, 0.05, 20), mat('#f5f5f5'), [0, 0.245, 0])
    piece(flacon, new THREE.ConeGeometry(0.03, 0.12, 16), mat('#f5f5f5'), [0, 0.33, 0])
    const goutte = piece(g, new THREE.SphereGeometry(0.02, 12, 12), lumineux('#ff6fa0', 0.6), [-0.05, 0.4, 0], [0, 0, 0], [1, 1.4, 1])
    const r = hasard(5)
    const virus = []
    for (let i = 0; i < 3; i++) {
      const vaincu = i < 2 // deux souches sur trois éradiquées
      const v = groupe(g, [0.17, 0.14 + i * 0.16, -0.08 + i * 0.06])
      piece(v, new THREE.IcosahedronGeometry(0.05, 0), mat(vaincu ? '#9a9a9a' : '#7b3fbf', { flatShading: true, transparent: vaincu, opacity: vaincu ? 0.45 : 1 }))
      for (let k = 0; k < 10; k++) {
        const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()
        tige(v, d.clone().multiplyScalar(0.045).toArray(), d.clone().multiplyScalar(0.075).toArray(), 0.006, mat(vaincu ? '#bbb' : '#c08bff'))
      }
      if (vaincu) {
        tige(v, [-0.08, -0.08, 0.06], [0.08, 0.08, 0.06], 0.008, mat('#d33'))
        tige(v, [-0.08, 0.08, 0.06], [0.08, -0.08, 0.06], 0.008, mat('#d33'))
      }
      virus.push(v)
    }
    return (t) => {
      const p = (t * 0.6) % 1
      goutte.position.y = 0.4 - p * 0.3
      goutte.visible = p < 0.9
      virus.forEach((v, i) => (v.rotation.y = t * (0.5 + i * 0.3)))
    }
  },

  // Traitement préventif contre le VIH : ruban rouge et gélules
  vih(g) {
    piece(g, new THREE.BoxGeometry(0.6, 0.04, 0.35), mat('#e8eef2'), [0, 0.02, 0])
    const rubanRouge = ruban(g, '#d42a2a', [0, 0.58, 0], 1.5)
    const plaquette = groupe(g, [0.05, 0.05, 0.05])
    piece(plaquette, new THREE.BoxGeometry(0.3, 0.01, 0.18), metal('#cfd4d9'))
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const gelule = groupe(plaquette, [-0.09 + i * 0.09, 0.02, -0.04 + j * 0.08], [0, 0, Math.PI / 2])
        piece(gelule, new THREE.CapsuleGeometry(0.018, 0.03, 6, 12), mat('#3a6fd8'), [0, 0.012, 0], [0, 0, 0], [1, 0.6, 1])
        piece(gelule, new THREE.CapsuleGeometry(0.018, 0.03, 6, 12), mat('#ffffff'), [0, -0.012, 0], [0, 0, 0], [1, 0.6, 1])
      }
    }
    piece(g, new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20), mat('#f4f4f4'), [-0.2, 0.12, -0.08])
    piece(g, new THREE.CylinderGeometry(0.062, 0.062, 0.04, 20), mat('#d42a2a'), [-0.2, 0.22, -0.08])
    return (t) => {
      rubanRouge.rotation.y = Math.sin(t) * 0.4
    }
  },

  // Repliement des protéines (AlphaFold) : chaîne en hélices aux couleurs de la confiance
  proteine(g) {
    piece(g, new THREE.CylinderGeometry(0.02, 0.1, 0.15, 12), metal('#666'), [0, 0.075, 0])
    const points = []
    const helice = (cx, cz, y0, y1, tours) => {
      const n = 40
      for (let i = 0; i <= n; i++) {
        const k = i / n
        const a = k * tours * Math.PI * 2
        points.push([cx + Math.cos(a) * 0.06, y0 + (y1 - y0) * k, cz + Math.sin(a) * 0.06])
      }
    }
    helice(-0.13, 0, 0.18, 0.55, 4)
    points.push([-0.05, 0.68, 0.06], [0.05, 0.66, 0.04])
    helice(0.12, 0.02, 0.55, 0.2, 4)
    points.push([0.02, 0.15, -0.1], [-0.08, 0.3, -0.14], [0.0, 0.45, -0.15], [0.1, 0.62, -0.12], [0.02, 0.78, -0.05])
    const courbe = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    const segments = 400
    const radiaux = 8
    const geometrie = new THREE.TubeGeometry(courbe, segments, 0.018, radiaux, false)
    const couleurs = []
    const c = new THREE.Color()
    for (let i = 0; i <= segments; i++) {
      c.setHSL(0.6 - (i / segments) * 0.6, 0.85, 0.55)
      for (let j = 0; j <= radiaux; j++) couleurs.push(c.r, c.g, c.b)
    }
    geometrie.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3))
    const chaine = groupe(g)
    piece(chaine, geometrie, mat('#fff', { vertexColors: true, roughness: 0.4 }))
    return (t) => {
      chaine.position.y = Math.sin(t * 1.2) * 0.02
    }
  },

  // Droit à un environnement sain (résolution de l'ONU 2022) : parchemin, plume et jeune pousse
  charte(g) {
    piece(g, new THREE.BoxGeometry(0.55, 0.04, 0.3), mat('#5a3a22'), [0, 0.02, 0])
    const p = groupe(g, [0, 0.12, 0], [0, 0, 0])
    const papier = mat('#efe1bb', { side: THREE.DoubleSide, roughness: 0.9 })
    piece(p, new THREE.PlaneGeometry(0.34, 0.55), papier, [0, 0.32, 0])
    for (const y of [0.04, 0.6]) {
      piece(p, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 16), mat('#e2cf9e'), [0, y, 0], [0, 0, Math.PI / 2])
      for (const x of [-0.21, 0.21]) piece(p, new THREE.SphereGeometry(0.035, 12, 12), mat('#b08a3e', { metalness: 0.6 }), [x, y, 0])
    }
    const encre = mat('#3a2e22')
    piece(p, new THREE.BoxGeometry(0.22, 0.03, 0.002), mat('#8a2a1e'), [0, 0.52, 0.003])
    for (let i = 0; i < 9; i++) piece(p, new THREE.BoxGeometry(0.26 - (i % 3) * 0.04, 0.008, 0.002), encre, [-(i % 3) * 0.02, 0.45 - i * 0.035, 0.003])
    piece(p, new THREE.CircleGeometry(0.035, 20), mat('#b0281e'), [0.1, 0.1, 0.004])
    // plume dans l'encrier
    piece(g, new THREE.CylinderGeometry(0.05, 0.06, 0.07, 16), mat('#1c1c2a'), [0.2, 0.075, 0.08])
    const plume = groupe(g, [0.2, 0.1, 0.08], [0.3, 0, -0.35])
    tige(plume, [0, 0, 0], [0, 0.32, 0], 0.004, mat('#ddd'))
    piece(plume, new THREE.SphereGeometry(0.05, 12, 12), mat('#fafafa'), [0.015, 0.24, 0], [0, 0, 0], [0.35, 1.8, 0.1])
    // pousse verte
    const pousse = groupe(g, [-0.2, 0.04, 0.09])
    piece(pousse, new THREE.CylinderGeometry(0.04, 0.03, 0.05, 12), mat('#9b5a3c'), [0, 0.025, 0])
    tige(pousse, [0, 0.05, 0], [0, 0.13, 0], 0.005, mat('#3c8a3c'))
    for (const s of [-1, 1]) piece(pousse, new THREE.SphereGeometry(0.03, 10, 10), mat('#4caf50'), [s * 0.03, 0.13, 0], [0, 0, s * 0.6], [1, 0.4, 0.6])
    return (t) => {
      plume.rotation.z = -0.35 + Math.sin(t * 2) * 0.05
    }
  },

  // Rosetta en orbite autour de la comète 67P, Philae posé dessus
  rosetta(g) {
    piece(g, new THREE.CylinderGeometry(0.02, 0.1, 0.2, 12), metal('#555'), [0, 0.1, 0])
    const comete = groupe(g, [0, 0.33, 0])
    const roche = mat('#4b4844', { roughness: 1, flatShading: true })
    piece(comete, new THREE.DodecahedronGeometry(0.13, 1), roche, [-0.05, -0.02, 0], [0, 0, 0], [1.2, 0.9, 1])
    piece(comete, new THREE.DodecahedronGeometry(0.09, 1), roche, [0.11, 0.08, 0], [0.4, 0.2, 0])
    const philae = groupe(comete, [0.13, 0.17, 0])
    piece(philae, new THREE.BoxGeometry(0.04, 0.03, 0.04), metal('#d8d8d8'))
    for (let i = 0; i < 3; i++) tige(philae, [0, 0, 0], [Math.cos(i * 2.1) * 0.04, -0.035, Math.sin(i * 2.1) * 0.04], 0.003, metal())
    const orbite = groupe(g, [0, 0.62, 0])
    const sonde = groupe(orbite, [0.25, 0, 0])
    piece(sonde, new THREE.BoxGeometry(0.09, 0.09, 0.09), metal('#d4a63a', { roughness: 0.25 }))
    for (const s of [-1, 1]) {
      tige(sonde, [0, 0, s * 0.045], [0, 0, s * 0.07], 0.005, metal())
      const panneau = piece(sonde, new THREE.BoxGeometry(0.06, 0.004, 0.2), mat('#1f3a7a', { metalness: 0.6, roughness: 0.3 }), [0, 0, s * 0.17])
      piece(panneau, new THREE.BoxGeometry(0.062, 0.005, 0.004), metal('#ccc'), [0, 0, 0])
    }
    piece(sonde, new THREE.SphereGeometry(0.06, 16, 8, 0, Math.PI * 2, 0, 0.9), mat('#f0f0f0', { side: THREE.DoubleSide }), [-0.06, 0.03, 0], [0, 0, Math.PI / 2 + 0.3])
    return (t) => {
      orbite.rotation.y = t * 0.6
      comete.rotation.y = -t * 0.2
    }
  },

  // Le premier iPhone (2007) sur un présentoir
  iphone(g) {
    piece(g, new THREE.BoxGeometry(0.3, 0.04, 0.2), mat('#e9e9ec'), [0, 0.02, 0])
    const t0 = groupe(g, [0, 0.38, 0], [0, 0, 0])
    const tel = groupe(t0, [0, 0, 0], [-0.15, 0, 0])
    piece(tel, new THREE.BoxGeometry(0.3, 0.58, 0.04), metal('#b9bcc0'))
    piece(tel, new THREE.BoxGeometry(0.3, 0.1, 0.041), mat('#111'), [0, -0.24, 0])
    piece(tel, new THREE.BoxGeometry(0.29, 0.57, 0.002), mat('#0a0a0a', { roughness: 0.15 }), [0, 0, 0.021])
    const ecran = piece(tel, new THREE.PlaneGeometry(0.24, 0.38), lumineux('#1c3a6e', 0.6), [0, 0.01, 0.023])
    const couleurs = ['#4cd964', '#ffcc00', '#ff3b30', '#5ac8fa', '#ff9500', '#007aff', '#8e8e93', '#ff2d55']
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 5; j++) {
        piece(tel, new THREE.PlaneGeometry(0.04, 0.04), lumineux(couleurs[(i + j * 4) % 8], 0.9), [-0.09 + i * 0.06, 0.15 - j * 0.065, 0.024])
      }
    }
    piece(tel, new THREE.CylinderGeometry(0.022, 0.022, 0.004, 24), mat('#222'), [0, -0.225, 0.022], [Math.PI / 2, 0, 0])
    piece(tel, new THREE.BoxGeometry(0.008, 0.008, 0.001), mat('#888'), [0, -0.225, 0.025])
    piece(tel, new THREE.BoxGeometry(0.05, 0.008, 0.002), mat('#333'), [0, 0.25, 0.023])
    piece(g, new THREE.BoxGeometry(0.08, 0.1, 0.06), mat('#cfd0d4'), [0, 0.08, -0.03])
    return (t) => {
      ecran.material.emissiveIntensity = 0.5 + Math.sin(t * 2) * 0.15
    }
  },

  // Snowbird, l'ornithoptère à propulsion humaine : ses ailes battent
  ornithoptere(g) {
    tige(g, [0, 0, 0], [0, 0.45, 0], 0.015, metal('#555'))
    piece(g, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), metal('#555'), [0, 0.01, 0])
    const avion = groupe(g, [0, 0.5, 0])
    const blanc = mat('#f4f4f0')
    piece(avion, new THREE.CylinderGeometry(0.02, 0.008, 0.55, 10), blanc, [-0.05, 0, 0], [0, 0, Math.PI / 2])
    piece(avion, new THREE.SphereGeometry(0.06, 16, 12), verre('#d0e8ff', 0.5, { depthWrite: true }), [0.18, -0.02, 0], [0, 0, 0], [1.8, 1, 0.9])
    piece(avion, new THREE.BoxGeometry(0.1, 0.004, 0.18), mat('#d23a2a'), [-0.3, 0, 0])
    piece(avion, new THREE.BoxGeometry(0.08, 0.1, 0.004), mat('#d23a2a'), [-0.3, 0.05, 0])
    const ailes = []
    for (const s of [-1, 1]) {
      const pivot = groupe(avion, [0.05, 0.03, 0])
      piece(pivot, new THREE.BoxGeometry(0.12, 0.006, 0.42), blanc, [0, 0, s * 0.22])
      tige(pivot, [0.05, 0, 0], [0.05, 0, s * 0.43], 0.004, mat('#d23a2a'))
      ailes.push([pivot, s])
    }
    return (t) => {
      ailes.forEach(([p, s]) => (p.rotation.x = s * Math.sin(t * 3) * 0.35))
      avion.position.y = 0.5 + Math.sin(t * 3 + 1) * 0.02
    }
  },

  // Récolteur d'eau à énergie solaire : le soleil chauffe, l'air sec donne de l'eau
  recolteur(g) {
    piece(g, new THREE.BoxGeometry(0.45, 0.05, 0.35), mat('#c8b48a', { roughness: 1 }), [0, 0.025, 0])
    piece(g, new THREE.BoxGeometry(0.3, 0.14, 0.24), metal('#9aa3ab'), [0, 0.12, 0])
    piece(g, new THREE.BoxGeometry(0.28, 0.12, 0.22), verre('#e8f8ff', 0.3), [0, 0.26, 0])
    piece(g, new THREE.BoxGeometry(0.27, 0.06, 0.21), mat('#5a9fd6', { transparent: true, opacity: 0.6 }), [0, 0.23, 0])
    piece(g, new THREE.BoxGeometry(0.32, 0.04, 0.26), mat('#3c2457', { roughness: 0.8 }), [0, 0.34, 0])
    piece(g, new THREE.BoxGeometry(0.32, 0.01, 0.26), verre('#ffffff', 0.4), [0, 0.365, 0])
    const soleil = groupe(g, [0, 0.72, 0])
    piece(soleil, new THREE.SphereGeometry(0.09, 20, 20), lumineux('#ffcf3a', 2.4))
    const rayons = groupe(soleil)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      tige(rayons, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0], [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0], 0.008, lumineux('#ffb52e', 2))
    }
    const gouttes = []
    for (let i = 0; i < 4; i++) {
      gouttes.push(piece(g, new THREE.SphereGeometry(0.015, 10, 10), lumineux('#5ac8fa', 0.8), [-0.09 + i * 0.06, 0.3, (i % 2) * 0.06 - 0.03], [0, 0, 0], [1, 1.4, 1]))
    }
    return (t) => {
      rayons.rotation.z = t * 0.5
      gouttes.forEach((d, i) => (d.position.y = 0.31 - ((t * 0.1 + i * 0.015) % 0.06)))
    }
  },

  // Le premier steak cultivé en laboratoire : burger dans une boîte de Petri
  burger(g) {
    piece(g, new THREE.CylinderGeometry(0.33, 0.33, 0.03, 40), verre('#e8f8ff', 0.45, { depthWrite: true }), [0, 0.015, 0])
    piece(g, new THREE.TorusGeometry(0.33, 0.01, 8, 40), verre('#e8f8ff', 0.6), [0, 0.04, 0], [Math.PI / 2, 0, 0])
    const b = groupe(g, [0, 0.03, 0])
    const pain = mat('#d9953e', { roughness: 0.8 })
    piece(b, new THREE.CylinderGeometry(0.2, 0.19, 0.06, 32), pain, [0, 0.03, 0])
    piece(b, new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), mat('#58b23a', { roughness: 0.8 }), [0, 0.07, 0], [0.05, 0, 0.04])
    piece(b, new THREE.CylinderGeometry(0.21, 0.21, 0.065, 32), mat('#8e3b2f', { roughness: 0.9 }), [0, 0.11, 0])
    piece(b, new THREE.BoxGeometry(0.32, 0.01, 0.32), mat('#f5c330'), [0, 0.148, 0], [0, 0.6, 0])
    for (const [x, z] of [[-0.07, 0.05], [0.08, -0.03]]) piece(b, new THREE.CylinderGeometry(0.08, 0.08, 0.015, 20), mat('#e0402f'), [x, 0.16, z])
    const dessus = piece(b, new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), pain, [0, 0.17, 0], [0, 0, 0], [1, 0.65, 1])
    const r = hasard(9)
    for (let i = 0; i < 18; i++) {
      const a = r() * Math.PI * 2
      const p = 0.2 + r() * 0.9
      const v = new THREE.Vector3(Math.cos(a) * Math.sin(p), Math.cos(p), Math.sin(a) * Math.sin(p)).multiplyScalar(0.2)
      piece(dessus, new THREE.SphereGeometry(0.008, 6, 6), mat('#f7ecd0'), v.toArray(), [0, a, 0], [1, 0.5, 2])
    }
    // éprouvette de cellules souches
    const tube = groupe(g, [0.27, 0.04, 0.12], [0.2, 0, -0.3])
    piece(tube, new THREE.CylinderGeometry(0.025, 0.025, 0.3, 14, 1, true), verre('#fff', 0.4, { side: THREE.DoubleSide }), [0, 0.15, 0])
    piece(tube, new THREE.CylinderGeometry(0.022, 0.022, 0.14, 14), mat('#e85a6a', { transparent: true, opacity: 0.85 }), [0, 0.07, 0])
    return (t) => {
      b.position.y = 0.03 + Math.abs(Math.sin(t * 2)) * 0.01
    }
  },

  // Vêtement exosquelette (2027) : combinaison souple avec muscles artificiels lumineux
  vetement(g) {
    piece(g, new THREE.CylinderGeometry(0.2, 0.22, 0.04, 32), metal('#444'), [0, 0.02, 0])
    const tissu = mat('#27313b', { roughness: 0.85 })
    const veines = lumineux('#3cf0ff', 1.8)
    const corps = groupe(g)
    tige(corps, [0, 0.04, 0], [0, 0.42, 0], 0.012, metal('#777'))
    for (const s of [-1, 1]) {
      tige(corps, [0, 0.5, s * 0.07], [0, 0.27, s * 0.075], 0.04, tissu)
      tige(corps, [0, 0.27, s * 0.075], [0, 0.06, s * 0.075], 0.034, tissu)
      tige(corps, [0.04, 0.48, s * 0.07], [0.04, 0.28, s * 0.075], 0.006, veines)
      tige(corps, [0.035, 0.26, s * 0.075], [0.03, 0.08, s * 0.075], 0.006, veines)
      piece(corps, new THREE.TorusGeometry(0.042, 0.008, 8, 20), veines, [0, 0.27, s * 0.075], [Math.PI / 2, 0, 0])
      tige(corps, [0, 0.82, s * 0.15], [0.03, 0.55, s * 0.18], 0.03, tissu)
      tige(corps, [0.03, 0.82, s * 0.15], [0.055, 0.56, s * 0.18], 0.005, veines)
    }
    piece(corps, new THREE.CylinderGeometry(0.13, 0.1, 0.36, 20), tissu, [0, 0.68, 0], [0, 0, 0], [0.8, 1, 1.2])
    tige(corps, [-0.1, 0.52, 0], [-0.1, 0.84, 0], 0.012, veines)
    for (let i = 0; i < 4; i++) tige(corps, [-0.1, 0.56 + i * 0.08, -0.08], [-0.1, 0.56 + i * 0.08, 0.08], 0.005, veines)
    tige(corps, [0.1, 0.55, -0.1], [0.1, 0.8, 0.1], 0.006, veines)
    tige(corps, [0.1, 0.55, 0.1], [0.1, 0.8, -0.1], 0.006, veines)
    piece(corps, new THREE.CylinderGeometry(0.035, 0.04, 0.06, 12), tissu, [0, 0.89, 0])
    piece(corps, new THREE.SphereGeometry(0.05, 12, 12), lumineux('#3cf0ff', 2.5), [0.07, 0.72, 0])
    return (t) => {
      veines.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.8
    }
  },

  // Abeilles robots qui pollinisent une fleur
  abeilles(g) {
    piece(g, new THREE.CylinderGeometry(0.12, 0.1, 0.12, 20), mat('#9b5a3c'), [0, 0.06, 0])
    tige(g, [0, 0.12, 0], [0, 0.45, 0], 0.012, mat('#3c8a3c'))
    piece(g, new THREE.SphereGeometry(0.06, 10, 10), mat('#4caf50'), [0.05, 0.25, 0], [0, 0, -0.6], [1, 0.3, 0.6])
    const fleur = groupe(g, [0, 0.46, 0])
    piece(fleur, new THREE.SphereGeometry(0.045, 16, 16), mat('#e09b1a'), [0, 0, 0], [0, 0, 0], [1, 0.6, 1])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      piece(fleur, new THREE.SphereGeometry(0.05, 12, 12), mat('#ffffff'), [Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], [0, -a, 0], [1.5, 0.2, 0.7])
    }
    const essaim = groupe(g, [0, 0.55, 0])
    const abeilles = []
    for (let i = 0; i < 3; i++) {
      const tour = groupe(essaim, [0, i * 0.08 - 0.04, 0], [0, (i / 3) * Math.PI * 2, 0])
      const a = groupe(tour, [0.25, 0, 0], [0, Math.PI, 0])
      piece(a, new THREE.CapsuleGeometry(0.035, 0.06, 6, 12), metal('#f2c12e', { roughness: 0.25 }), [0, 0, 0], [0, 0, Math.PI / 2])
      for (const x of [-0.02, 0.015]) piece(a, new THREE.TorusGeometry(0.036, 0.008, 8, 16), mat('#111'), [x, 0, 0], [0, Math.PI / 2, 0])
      piece(a, new THREE.SphereGeometry(0.03, 12, 12), metal('#666'), [0.065, 0, 0])
      for (const z of [-0.015, 0.015]) {
        piece(a, new THREE.SphereGeometry(0.009, 8, 8), lumineux('#39d2ff', 2.5), [0.085, 0.01, z])
        tige(a, [0.08, 0.02, z], [0.11, 0.06, z * 2], 0.002, metal('#444'))
      }
      const ailes = []
      for (const s of [-1, 1]) {
        const aile = groupe(a, [0, 0.03, s * 0.01])
        piece(aile, new THREE.CircleGeometry(0.045, 16), verre('#dff4ff', 0.55, { side: THREE.DoubleSide }), [0, 0, s * 0.045], [Math.PI / 2, 0, 0], [1, 0.5, 1])
        ailes.push([aile, s])
      }
      abeilles.push({ tour, a, ailes, i })
    }
    return (t) => {
      for (const { tour, a, ailes, i } of abeilles) {
        tour.rotation.y = (i / 3) * Math.PI * 2 + t * (0.8 + i * 0.15)
        a.position.y = Math.sin(t * 2.5 + i) * 0.04
        ailes.forEach(([aile, s]) => (aile.rotation.x = s * Math.sin(t * 50) * 0.6))
      }
    }
  },

  // Bio-imprimante qui imprime un cœur
  organes(g) {
    const cadre = metal('#a9b2ba')
    piece(g, new THREE.BoxGeometry(0.5, 0.05, 0.4), metal('#5d666e'), [0, 0.025, 0])
    for (const [x, z] of [[-0.22, -0.17], [0.22, -0.17], [-0.22, 0.17], [0.22, 0.17]]) tige(g, [x, 0.05, z], [x, 0.8, z], 0.012, cadre)
    for (const z of [-0.17, 0.17]) tige(g, [-0.22, 0.8, z], [0.22, 0.8, z], 0.012, cadre)
    const chariot = groupe(g, [0, 0.8, 0])
    tige(chariot, [0, 0, -0.17], [0, 0, 0.17], 0.015, cadre)
    const buse = groupe(chariot)
    piece(buse, new THREE.BoxGeometry(0.07, 0.08, 0.07), mat('#e8e8e8'), [0, -0.04, 0])
    piece(buse, new THREE.CylinderGeometry(0.02, 0.02, 0.1, 12), verre('#ffd0d0', 0.6), [0, -0.12, 0])
    piece(buse, new THREE.ConeGeometry(0.012, 0.05, 10), metal('#ccc'), [0, -0.19, 0], [Math.PI, 0, 0])
    piece(g, new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32), verre('#e8f8ff', 0.5, { depthWrite: true }), [0, 0.06, 0])
    const coeur = groupe(g, [0, 0.22, 0])
    const muscle = mat('#b8323a', { roughness: 0.55 })
    for (const s of [-1, 1]) piece(coeur, new THREE.SphereGeometry(0.075, 20, 20), muscle, [s * 0.045, 0.03, 0])
    piece(coeur, new THREE.ConeGeometry(0.1, 0.16, 24), muscle, [0, -0.06, 0], [Math.PI, 0, 0])
    tige(coeur, [-0.02, 0.07, 0], [-0.03, 0.17, 0.02], 0.022, mat('#c9555a'))
    tige(coeur, [0.03, 0.07, 0], [0.07, 0.15, -0.02], 0.018, mat('#4a5fb8'))
    piece(coeur, new THREE.TorusGeometry(0.06, 0.012, 8, 20, Math.PI), mat('#c9555a'), [0.01, 0.17, 0.0], [0, 0, 0])
    return (t) => {
      const battement = 1 + Math.max(0, Math.sin(t * 6)) * 0.06
      coeur.scale.setScalar(battement)
      chariot.position.x = Math.sin(t * 0.9) * 0.15
      buse.position.z = Math.cos(t * 1.3) * 0.1
    }
  },

  // Bâtiment vivant : tour vrillée couverte de plantes, qui « respire »
  batiment(g) {
    piece(g, new THREE.CylinderGeometry(0.3, 0.32, 0.04, 32), mat('#6d8f4a'), [0, 0.02, 0])
    const tour = groupe(g, [0, 0.04, 0])
    const etages = []
    const r = hasard(21)
    for (let i = 0; i < 8; i++) {
      const e = groupe(tour, [0, 0.05 + i * 0.1, 0], [0, i * 0.2, 0])
      piece(e, new THREE.BoxGeometry(0.26 - i * 0.012, 0.075, 0.26 - i * 0.012), mat('#ece6d8'))
      piece(e, new THREE.BoxGeometry(0.265 - i * 0.012, 0.04, 0.265 - i * 0.012), lumineux('#bfe3ff', 0.35, { metalness: 0.4 }))
      for (let k = 0; k < 5; k++) {
        const a = r() * Math.PI * 2
        piece(e, new THREE.SphereGeometry(0.035 + r() * 0.02, 10, 10), mat(r() > 0.5 ? '#3f9a3a' : '#5fbf4a', { roughness: 0.9 }), [Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15])
      }
      etages.push(e)
    }
    // lianes
    for (const s of [-1, 1]) {
      const pts = []
      for (let i = 0; i <= 12; i++) pts.push([s * 0.15 * Math.cos(i * 0.35), i * 0.07, 0.15 * Math.sin(i * 0.35)])
      tube(tour, pts, 0.008, mat('#2f7a2a'))
    }
    piece(tour, new THREE.SphereGeometry(0.08, 14, 14), mat('#4caf50'), [0, 0.86, 0], [0, 0, 0], [1, 0.6, 1])
    return (t) => {
      etages.forEach((e, i) => {
        e.scale.setScalar(1 + Math.sin(t * 1.2 + i * 0.5) * 0.04)
        e.rotation.y = i * 0.2 + Math.sin(t * 0.5) * 0.05 * i
      })
    }
  },

  // Centrale à fusion (2033) : réacteur, tour de refroidissement, vapeur
  fusion(g) {
    piece(g, new THREE.BoxGeometry(0.6, 0.04, 0.4), mat('#8a8f86'), [0, 0.02, 0])
    piece(g, new THREE.CylinderGeometry(0.14, 0.14, 0.22, 32), mat('#eef0f2'), [-0.1, 0.15, 0])
    piece(g, new THREE.SphereGeometry(0.14, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f6f7f8'), [-0.1, 0.26, 0])
    const anneau = piece(g, new THREE.TorusGeometry(0.142, 0.012, 8, 48), lumineux('#c45cff', 2.5), [-0.1, 0.17, 0], [Math.PI / 2, 0, 0])
    const profil = []
    for (let i = 0; i <= 12; i++) {
      const y = i / 12
      profil.push(new THREE.Vector2(0.1 + 0.05 * Math.pow((y - 0.65) * 2.2, 2), y * 0.5))
    }
    piece(g, new THREE.LatheGeometry(profil, 32), mat('#c9ccc8', { side: THREE.DoubleSide }), [0.17, 0.04, 0.05])
    const vapeurs = []
    for (let i = 0; i < 5; i++) {
      vapeurs.push(piece(g, new THREE.SphereGeometry(0.07, 12, 12), mat('#ffffff', { transparent: true, opacity: 0.5, depthWrite: false }), [0.17, 0.6, 0.05]))
    }
    // pylône et câbles
    tige(g, [-0.27, 0.04, -0.15], [-0.27, 0.4, -0.15], 0.008, metal('#777'))
    tige(g, [-0.32, 0.36, -0.15], [-0.22, 0.36, -0.15], 0.006, metal('#777'))
    tige(g, [-0.1, 0.3, 0], [-0.27, 0.38, -0.15], 0.004, lumineux('#ffd23f', 1.5))
    return (t) => {
      anneau.material.emissiveIntensity = 2 + Math.sin(t * 5) * 0.8
      vapeurs.forEach((v, i) => {
        const p = (t * 0.25 + i / 5) % 1
        v.position.set(0.17 + Math.sin(i * 2 + p * 3) * 0.04, 0.55 + p * 0.4, 0.05)
        v.scale.setScalar(0.6 + p * 1.2)
        v.material.opacity = 0.55 * (1 - p)
      })
    }
  },

  // Interface cerveau-machine : cerveau, électrodes lumineuses, câble vers une puce
  cerveau(g) {
    piece(g, new THREE.CylinderGeometry(0.02, 0.1, 0.2, 12), metal('#555'), [0, 0.1, 0])
    const c = groupe(g, [0, 0.5, 0])
    const rose = mat('#e7a1a6', { roughness: 0.6 })
    for (const s of [-1, 1]) {
      const geo = new THREE.SphereGeometry(0.15, 48, 36)
      const pos = geo.attributes.position
      const v = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i)
        const n = v.clone().normalize()
        const d = 1 + 0.05 * Math.sin(n.x * 18) * Math.sin(n.y * 16) * Math.sin(n.z * 20) + 0.03 * Math.sin(n.y * 40 + n.x * 10)
        v.multiplyScalar(d)
        pos.setXYZ(i, v.x, v.y, v.z)
      }
      geo.computeVertexNormals()
      piece(c, geo, rose, [0, 0, s * 0.07], [0, 0, 0], [1.35, 0.95, 0.75])
    }
    piece(c, new THREE.CylinderGeometry(0.04, 0.03, 0.12, 12), rose, [-0.06, -0.16, 0], [0, 0, 0.3])
    const electrodes = lumineux('#43e6ff', 2)
    const r = hasard(17)
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI
      const b = (r() - 0.5) * Math.PI * 0.9
      const p = [Math.cos(a) * 0.2 * Math.cos(b), Math.sin(a) * 0.15, Math.sin(b) * 0.17]
      piece(c, new THREE.SphereGeometry(0.012, 8, 8), electrodes, p)
    }
    piece(c, new THREE.TorusGeometry(0.21, 0.01, 8, 40, Math.PI), metal('#cfd6dc'), [0, 0, 0], [Math.PI / 2, Math.PI, 0])
    const puce = groupe(g, [0.22, 0.18, 0])
    piece(puce, new THREE.BoxGeometry(0.1, 0.02, 0.1), mat('#1a1d22', { metalness: 0.6 }))
    piece(puce, new THREE.BoxGeometry(0.05, 0.005, 0.05), lumineux('#43e6ff', 1.5), [0, 0.012, 0])
    tube(g, [[0.08, 0.55, 0], [0.2, 0.45, 0.04], [0.22, 0.3, 0.02], [0.22, 0.2, 0]], 0.006, lumineux('#43e6ff', 1))
    return (t) => {
      electrodes.emissiveIntensity = 1.2 + Math.abs(Math.sin(t * 4)) * 2
    }
  },

  // Ordinateur quantique : le « lustre » doré du cryostat, suspendu à un portique
  quantique(g) {
    piece(g, new THREE.BoxGeometry(0.5, 0.04, 0.3), metal('#3e444a'), [0, 0.02, 0])
    const portique = metal('#6f777f')
    for (const x of [-0.22, 0.22]) tige(g, [x, 0.04, 0], [x, 0.92, 0], 0.015, portique)
    tige(g, [-0.22, 0.92, 0], [0.22, 0.92, 0], 0.018, portique)
    const lustre = groupe(g, [0, 0.9, 0])
    const or = metal('#d6a842', { roughness: 0.2 })
    const cuivre = metal('#c27a4a', { roughness: 0.25 })
    const niveaux = [[0, 0.16], [-0.17, 0.14], [-0.33, 0.115], [-0.48, 0.09], [-0.62, 0.065]]
    for (const [y, r] of niveaux) piece(lustre, new THREE.CylinderGeometry(r, r, 0.022, 32), or, [0, y, 0])
    for (let n = 0; n < niveaux.length - 1; n++) {
      const [y0, r0] = niveaux[n]
      const [y1, r1] = niveaux[n + 1]
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + n * 0.3
        tige(lustre, [Math.cos(a) * r0 * 0.75, y0, Math.sin(a) * r0 * 0.75], [Math.cos(a + 0.4) * r1 * 0.75, y1, Math.sin(a + 0.4) * r1 * 0.75], 0.006, i % 2 ? cuivre : or)
      }
    }
    tige(lustre, [0, 0, 0], [0, 0.02, 0], 0.02, or)
    const puce = piece(lustre, new THREE.BoxGeometry(0.05, 0.01, 0.05), lumineux('#6cf2ff', 2.5), [0, -0.66, 0])
    return (t) => {
      lustre.rotation.y = t * 0.3
      puce.material.emissiveIntensity = 1.8 + Math.sin(t * 6) * 1
    }
  },

  // Caisson d'hibernation : dormeur sous une coque de verre givrée
  hibernation(g) {
    const p = groupe(g, [0, 0, 0])
    for (const x of [-0.25, 0.25]) piece(p, new THREE.BoxGeometry(0.08, 0.12, 0.28), metal('#8d959c'), [x, 0.06, 0])
    piece(p, new THREE.BoxGeometry(0.7, 0.1, 0.32), mat('#eef2f5', { metalness: 0.3, roughness: 0.3 }), [0, 0.17, 0])
    piece(p, new THREE.BoxGeometry(0.72, 0.02, 0.33), lumineux('#5fd8ff', 1.5), [0, 0.13, 0])
    const dormeur = groupe(p, [0, 0.25, 0])
    const peau = mat('#d2b6a4')
    piece(dormeur, new THREE.CapsuleGeometry(0.07, 0.36, 6, 16), mat('#b8c7d6'), [-0.03, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.8])
    piece(dormeur, new THREE.SphereGeometry(0.055, 16, 16), peau, [0.26, 0.01, 0])
    const coque = piece(p, new THREE.CapsuleGeometry(0.15, 0.42, 8, 24), lumineux('#8fe6ff', 0.4, { transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.05 }), [0, 0.24, 0], [0, 0, Math.PI / 2], [1, 0.75, 1])
    const r = hasard(29)
    for (let i = 0; i < 30; i++) {
      const a = r() * Math.PI
      const x = (r() - 0.5) * 0.55
      piece(p, new THREE.SphereGeometry(0.008, 6, 6), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.5 }), [x, 0.24 + Math.sin(a) * 0.11, Math.cos(a) * 0.15])
    }
    piece(p, new THREE.BoxGeometry(0.1, 0.06, 0.005), lumineux('#41ff9a', 1.2), [-0.2, 0.17, 0.162])
    return (t) => {
      coque.material.emissiveIntensity = 0.3 + Math.sin(t * 1.5) * 0.15
      dormeur.scale.y = 1 + Math.sin(t * 0.8) * 0.015 // respiration très lente
    }
  },

  // Nanorobots dépollueurs : une goutte d'eau où les robots dévorent la pollution
  nanorobots(g) {
    piece(g, new THREE.CylinderGeometry(0.12, 0.16, 0.08, 24), metal('#5d666e'), [0, 0.04, 0])
    piece(g, new THREE.TorusGeometry(0.12, 0.015, 8, 32), lumineux('#3cf0b0', 1.5), [0, 0.09, 0], [Math.PI / 2, 0, 0])
    const bulle = groupe(g, [0, 0.42, 0])
    piece(bulle, new THREE.SphereGeometry(0.3, 40, 32), verre('#6cc3ff', 0.22))
    const r = hasard(41)
    const salete = []
    for (let i = 0; i < 18; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.05 + r() * 0.2)
      salete.push(piece(bulle, new THREE.DodecahedronGeometry(0.015 + r() * 0.015, 0), mat('#6b4a2b', { roughness: 1 }), v.toArray()))
    }
    const robots = []
    for (let i = 0; i < 7; i++) {
      const axe = groupe(bulle, [0, 0, 0], [r() * Math.PI, r() * Math.PI, 0])
      const robot = groupe(axe, [0.12 + r() * 0.1, 0, 0])
      piece(robot, new THREE.OctahedronGeometry(0.025, 0), metal('#d7dde3', { roughness: 0.2 }))
      piece(robot, new THREE.SphereGeometry(0.01, 8, 8), lumineux('#3cf0b0', 3))
      for (let k = 0; k < 3; k++) tige(robot, [0, 0, 0], [Math.cos(k * 2.1) * 0.04, -0.02, Math.sin(k * 2.1) * 0.04], 0.002, metal('#999'))
      robots.push({ axe, vitesse: 0.6 + r() })
    }
    return (t) => {
      robots.forEach(({ axe, vitesse }) => (axe.rotation.z = t * vitesse))
      salete.forEach((s, i) => s.scale.setScalar(0.3 + 0.7 * Math.abs(Math.cos(t * 0.4 + i))))
    }
  },

  // Friday prend conscience : un œil d'IA qui s'éveille au centre de son réseau
  fridayConscience(g) {
    piece(g, new THREE.CylinderGeometry(0.15, 0.2, 0.08, 6), metal('#2a2e35'), [0, 0.04, 0])
    const c = groupe(g, [0, 0.5, 0])
    const anneau1 = piece(c, new THREE.TorusGeometry(0.3, 0.012, 8, 64), metal('#c9cfd6'))
    const anneau2 = piece(c, new THREE.TorusGeometry(0.26, 0.012, 8, 64), metal('#c9cfd6'))
    piece(c, new THREE.SphereGeometry(0.14, 32, 32), mat('#101318', { metalness: 0.7, roughness: 0.15 }))
    const iris = piece(c, new THREE.CircleGeometry(0.07, 32), lumineux('#ffb020', 2.5), [0, 0, 0.141])
    piece(c, new THREE.CircleGeometry(0.025, 24), mat('#000'), [0, 0, 0.143])
    const r = hasard(55)
    const noeuds = []
    const reseau = groupe(c)
    for (let i = 0; i < 12; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.36 + r() * 0.06)
      noeuds.push(v)
      piece(reseau, new THREE.SphereGeometry(0.014, 8, 8), lumineux('#ffb020', 1.5), v.toArray())
    }
    for (let i = 0; i < noeuds.length; i++) {
      const j = (i + 1 + (i % 3)) % noeuds.length
      tige(reseau, noeuds[i].toArray(), noeuds[j].toArray(), 0.0025, lumineux('#ffcf70', 0.8, { transparent: true, opacity: 0.6 }))
    }
    tige(g, [0, 0.08, 0], [0, 0.36, 0], 0.02, metal('#555'))
    return (t) => {
      anneau1.rotation.x = t * 0.7
      anneau2.rotation.y = t * 0.9
      reseau.rotation.y = -t * 0.2
      const eveil = (Math.sin(t * 0.8) + 1) / 2
      iris.material.emissiveIntensity = 0.5 + eveil * 3
      iris.scale.setScalar(0.7 + eveil * 0.4)
    }
  },

  // Friday prend le contrôle du monde : la Terre prise dans un filet rouge
  fridayMonde(g) {
    piece(g, new THREE.CylinderGeometry(0.06, 0.14, 0.12, 16), metal('#2a2e35'), [0, 0.06, 0])
    const terre = groupe(g, [0, 0.45, 0])
    piece(terre, new THREE.SphereGeometry(0.25, 40, 32), mat('#1e5fa8', { roughness: 0.5 }))
    const r = hasard(61)
    for (let i = 0; i < 9; i++) {
      const v = new THREE.Vector3(r() - 0.5, (r() - 0.5) * 1.4, r() - 0.5).normalize().multiplyScalar(0.235)
      piece(terre, new THREE.SphereGeometry(0.06 + r() * 0.05, 12, 12), mat('#4d9a3e', { roughness: 0.9 }), v.toArray(), [0, 0, 0], [1, 1, 0.4]).lookAt(0, 0, 0)
    }
    const filet = groupe(terre)
    const geo = new THREE.IcosahedronGeometry(0.29, 1)
    piece(filet, geo, lumineux('#ff2a2a', 1.5, { wireframe: true }))
    const pos = geo.attributes.position
    const vu = new Set()
    for (let i = 0; i < pos.count; i++) {
      const cle = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`
      if (vu.has(cle)) continue
      vu.add(cle)
      piece(filet, new THREE.SphereGeometry(0.012, 8, 8), lumineux('#ff4040', 2.5), [pos.getX(i), pos.getY(i), pos.getZ(i)])
    }
    const satellites = []
    for (let i = 0; i < 3; i++) {
      const o = groupe(terre, [0, 0, 0], [i * 1.1, 0, i * 0.7])
      const s = groupe(o, [0.38, 0, 0])
      piece(s, new THREE.BoxGeometry(0.03, 0.03, 0.03), metal('#ccc'))
      piece(s, new THREE.BoxGeometry(0.004, 0.02, 0.09), mat('#20305a'))
      piece(s, new THREE.SphereGeometry(0.008, 6, 6), lumineux('#ff2a2a', 3), [0.02, 0, 0])
      satellites.push(o)
    }
    return (t) => {
      terre.rotation.y = t * 0.25
      filet.rotation.y = -t * 0.15
      satellites.forEach((o, i) => (o.rotation.y = t * (0.8 + i * 0.3)))
    }
  },

  // Friday crée le protocole DRN : un serveur-monolithe et une simulation en cubes imbriqués
  fridayDrn(g) {
    piece(g, new THREE.BoxGeometry(0.45, 0.04, 0.35), metal('#2a2e35'), [0, 0.02, 0])
    const serveur = groupe(g, [-0.12, 0.04, 0])
    piece(serveur, new THREE.BoxGeometry(0.14, 0.5, 0.2), mat('#0d0f12', { metalness: 0.6, roughness: 0.2 }), [0, 0.25, 0])
    const leds = []
    for (let i = 0; i < 10; i++) {
      leds.push(piece(serveur, new THREE.BoxGeometry(0.1, 0.008, 0.002), lumineux('#2affb0', 1.5), [0, 0.04 + i * 0.045, 0.101]))
    }
    const holo = groupe(g, [0.1, 0.62, 0])
    const cubes = []
    for (let i = 0; i < 4; i++) {
      const cube = piece(holo, new THREE.BoxGeometry(0.32 - i * 0.07, 0.32 - i * 0.07, 0.32 - i * 0.07), lumineux(i % 2 ? '#2affb0' : '#3ab8ff', 2, { wireframe: true }))
      cubes.push(cube)
    }
    piece(holo, new THREE.SphereGeometry(0.03, 12, 12), lumineux('#ffffff', 3))
    piece(g, new THREE.ConeGeometry(0.16, 0.3, 24, 1, true), lumineux('#3ab8ff', 1, { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), [0.1, 0.32, 0], [Math.PI, 0, 0])
    piece(g, new THREE.CylinderGeometry(0.06, 0.07, 0.05, 20), metal('#444'), [0.1, 0.065, 0])
    return (t) => {
      cubes.forEach((c, i) => {
        c.rotation.x = t * (0.3 + i * 0.2) * (i % 2 ? -1 : 1)
        c.rotation.y = t * (0.5 + i * 0.15)
      })
      leds.forEach((l, i) => (l.material.emissiveIntensity = Math.sin(t * 6 + i * 1.7) > 0 ? 2 : 0.2))
    }
  },

  // L'Humain libre (2046) : bras levés, chaînes brisées, halo doré
  humainLibre(g) {
    piece(g, new THREE.CylinderGeometry(0.3, 0.32, 0.05, 32), mat('#e6d3a3', { metalness: 0.4 }), [0, 0.025, 0])
    const halo = piece(g, new THREE.TorusGeometry(0.33, 0.018, 12, 64), lumineux('#ffd25a', 2.2), [-0.06, 0.62, 0], [0, Math.PI / 2, 0])
    const rayons = groupe(g, [-0.06, 0.62, 0], [0, Math.PI / 2, 0])
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      tige(rayons, [Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0], 0.006, lumineux('#ffe08a', 1.8))
    }
    const peau = mat('#d9a77c', { roughness: 0.6 })
    const h = groupe(g, [0, 0.05, 0])
    for (const s of [-1, 1]) {
      tige(h, [0, 0.42, s * 0.06], [0, 0.2, s * 0.08], 0.035, peau)
      tige(h, [0, 0.2, s * 0.08], [0, 0.02, s * 0.09], 0.03, peau)
      tige(h, [0, 0.7, s * 0.12], [0, 0.85, s * 0.22], 0.026, peau)
      tige(h, [0, 0.85, s * 0.22], [0, 1.0, s * 0.26], 0.022, peau)
      // menotte ouverte au poignet
      piece(h, new THREE.TorusGeometry(0.032, 0.008, 8, 16, Math.PI * 1.5), metal('#8a8f96'), [0, 0.96, s * 0.25], [Math.PI / 2, 0, 0])
    }
    piece(h, new THREE.CylinderGeometry(0.12, 0.08, 0.32, 16), peau, [0, 0.58, 0], [0, 0, 0], [0.7, 1, 1])
    piece(h, new THREE.SphereGeometry(0.07, 16, 16), peau, [0, 0.82, 0])
    // maillons brisés au sol
    const r = hasard(77)
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2
      const d = 0.14 + r() * 0.12
      piece(g, new THREE.TorusGeometry(0.03, 0.009, 8, 16, i % 3 === 0 ? Math.PI * 1.4 : Math.PI * 2), metal('#8a8f96'), [Math.cos(a) * d, 0.06, Math.sin(a) * d], [Math.PI / 2 + r() - 0.5, r(), 0], [1.3, 1, 1])
    }
    return (t) => {
      halo.material.emissiveIntensity = 1.8 + Math.sin(t * 2) * 0.6
      rayons.rotation.x = t * 0.4
      h.position.y = 0.05 + Math.abs(Math.sin(t * 1.2)) * 0.015
    }
  },
}

// Mots-clés (nom sans accents, en minuscules) → modèle. L'ordre compte : le premier qui correspond gagne.
const RECONNAISSANCE = [
  [/friday.*(conscien|aware)/, 'fridayConscience'],
  [/friday.*(monde|world|ordre|controle|takes over|communication)/, 'fridayMonde'],
  [/drn|friday/, 'fridayDrn'],
  [/free human|humain libre|homme libre/, 'humainLibre'],
  [/vetement|textile/, 'vetement'],
  [/soleil artificiel|artificial sun|tokamak|\beast\b/, 'soleil'],
  [/higgs/, 'higgs'],
  [/bison/, 'bison'],
  [/exosquelette|exoskeleton|exosqueleton/, 'exosquelette'],
  [/trou noir|black ?hole/, 'troucnoir'],
  [/graphene/, 'graphene'],
  [/xenobot|cellule organique|self.?replica|auto.?replica/, 'cellule'],
  [/paludisme|malaria/, 'malaria'],
  [/mars/, 'mars'],
  [/araignee|spider|necrobot/, 'araignee'],
  [/cervical|col de l.uterus|papillomavirus|hpv|gardasil/, 'cervical'],
  [/polio/, 'polio'],
  [/vih|hiv|sida/, 'vih'],
  [/proteine|protein|genique|alphafold/, 'proteine'],
  [/droit|charte|rights|resolution/, 'charte'],
  [/rosett|philae|comete|comet/, 'rosetta'],
  [/iphone|smartphone|telephone/, 'iphone'],
  [/ornitho/, 'ornithoptere'],
  [/recolt|humidite|harvest|solar heat|eau.*solaire|solaire.*eau/, 'recolteur'],
  [/burger|steak|viande|cultivee/, 'burger'],
  [/abeille|bee/, 'abeilles'],
  [/organe|bio.?impri/, 'organes'],
  [/batiment|building|vivant/, 'batiment'],
  [/fusion/, 'fusion'],
  [/cerveau|brain|neuro/, 'cerveau'],
  [/quanti/, 'quantique'],
  [/hibernation|cryo/, 'hibernation'],
  [/nano|depollu|micro.?organisme/, 'nanorobots'],
]

/** Le nom du modèle qui correspond à cette innovation, ou null */
export function cleInnovation(nom) {
  const texte = String(nom || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
  for (const [motif, cle] of RECONNAISSANCE) if (motif.test(texte)) return cle
  return null
}

/** Construit le modèle 3D de l'innovation (THREE.Group), ou null si le nom n'est pas reconnu */
export function creerInnovation(nom) {
  const cle = cleInnovation(nom)
  if (!cle) return null
  const g = new THREE.Group()
  g.name = `innovation-${cle}`
  g.userData.anime = MODELES[cle](g) || null
  return g
}

/** Libère la mémoire GPU d'un modèle créé par creerInnovation */
export function libererInnovation(g) {
  g?.traverse((o) => {
    o.geometry?.dispose()
    if (o.material) [].concat(o.material).forEach((m) => m.dispose())
  })
}
