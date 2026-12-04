// Fausses données qui imitent la base Supabase (mêmes tables, mêmes colonnes : voir SUPABASE.md).
// Les fonctions renvoient { data, error } comme Supabase, pour que api.js traite tout pareil.
// Wagons "reel" (2006-2026) : inventions réelles et sourcées. "futur" (2027-2046) : fiction, sans source.

// --- Fausses requêtes (on renvoie les lignes entières : api.js ne lit que ce qu'il lui faut) ---

// Imite : supabase.from('wagons').select(...).order('ordre')
export async function selectWagons() {
  await attendre(600)
  const tries = [...wagons].sort((a, b) => a.ordre - b.ordre)
  return { data: tries, error: null }
}

// Imite : supabase.from('wagons').select('..., objets(...)').eq('id', id).single()
export async function selectWagonAvecObjets(id) {
  await attendre(600)
  const wagon = wagons.find((w) => String(w.id) === String(id))
  if (!wagon) return erreurAucuneLigne()

  const sesObjets = objets.filter((o) => o.wagon_id === wagon.id).sort((a, b) => a.annee - b.annee)
  return { data: { ...wagon, objets: sesObjets }, error: null }
}

// Imite : supabase.from('objets').select('..., sources(...)').eq('id', id).single()
export async function selectObjetAvecSources(id) {
  await attendre(500)
  const objet = objets.find((o) => String(o.id) === String(id))
  if (!objet) return erreurAucuneLigne()

  const sesSources = sources.filter((s) => s.objet_id === objet.id)
  return { data: { ...objet, sources: sesSources }, error: null }
}

// La réponse de Supabase quand .single() ne trouve aucune ligne
function erreurAucuneLigne() {
  return {
    data: null,
    error: { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object' },
  }
}

// Attend pendant ms millisecondes (pour simuler le temps de réponse du réseau)
function attendre(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// --- Fausses tables ---
// modele_path : chemin du .glb dans le bucket ; en mock, fichier de public/modeles/ (null = forme de secours)
// Pour l'instant, les 8 wagons utilisent le même modèle (en attendant un modèle par époque)
// position_x / position_z : x de -10 (porte arrière) à 10 (porte du fond), z de -2.5 à 2.5

// Table "wagons"
export const wagons = [
  {
    id: 1,
    debut: 2006,
    fin: 2010,
    titre: "De l'infiniment petit à l'infiniment grand",
    periode: 'reel',
    ordre: 1,
    modele_path: 'wagon.glb',
  },
  {
    id: 2,
    debut: 2011,
    fin: 2015,
    titre: "Réécrire le vivant, écouter l'Univers",
    periode: 'reel',
    ordre: 2,
    modele_path: 'wagon.glb',
  },
  {
    id: 3,
    debut: 2016,
    fin: 2020,
    titre: 'Apprendre, observer, soigner',
    periode: 'reel',
    ordre: 3,
    modele_path: 'wagon.glb',
  },
  {
    id: 4,
    debut: 2021,
    fin: 2026,
    titre: 'Voir plus loin, protéger la Terre',
    periode: 'reel',
    ordre: 4,
    modele_path: 'wagon.glb',
  },
  {
    id: 5,
    debut: 2027,
    fin: 2031,
    titre: "De l'eau et des mots pour tous",
    periode: 'futur',
    ordre: 5,
    modele_path: 'wagon.glb',
  },
  {
    id: 6,
    debut: 2032,
    fin: 2036,
    titre: 'Soigner et habiter autrement',
    periode: 'futur',
    ordre: 6,
    modele_path: 'wagon.glb',
  },
  {
    id: 7,
    debut: 2037,
    fin: 2041,
    titre: 'Réparer la planète',
    periode: 'futur',
    ordre: 7,
    modele_path: 'wagon.glb',
  },
  {
    id: 8,
    debut: 2042,
    fin: 2046,
    titre: "Relier l'Humanité",
    periode: 'futur',
    ordre: 8,
    modele_path: 'wagon.glb',
  },
]

// Table "objets" (wagon_id = le wagon qui expose l'objet)
export const objets = [
  // --- Wagon 2006-2010 (réel) ---
  {
    id: 1,
    wagon_id: 1,
    nom: 'Les cellules souches reprogrammées (iPS)',
    annee: 2006,
    inventeurs: ['Shinya Yamanaka', 'Kazutoshi Takahashi'],
    description: "Shinya Yamanaka montre qu'on peut « reprogrammer » des cellules adultes en cellules souches capables de devenir n'importe quel type de cellule. Cette découverte lui vaut le prix Nobel de médecine 2012.",
    periode: 'reel',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 2,
    wagon_id: 1,
    nom: 'Le Grand collisionneur de hadrons (LHC)',
    annee: 2008,
    inventeurs: ['CERN'],
    description: 'Mis en service en 2008, le LHC est le plus grand accélérateur de particules du monde : un anneau de 27 km sous la frontière franco-suisse. Il a permis de découvrir le boson de Higgs en 2012.',
    periode: 'reel',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 3,
    wagon_id: 1,
    nom: 'Le télescope spatial Kepler',
    annee: 2009,
    inventeurs: ['NASA', 'William Borucki (chercheur principal)'],
    description: 'Lancé en 2009, Kepler a surveillé environ 150 000 étoiles pour repérer les petites baisses de lumière causées par le passage de planètes. Il a découvert plus de 2 600 exoplanètes confirmées.',
    periode: 'reel',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2011-2015 (réel) ---
  {
    id: 4,
    wagon_id: 2,
    nom: 'Les ciseaux génétiques CRISPR-Cas9',
    annee: 2012,
    inventeurs: ['Emmanuelle Charpentier', 'Jennifer Doudna'],
    description: "Emmanuelle Charpentier et Jennifer Doudna montrent qu'un mécanisme de défense des bactéries peut servir de « ciseaux » pour couper l'ADN à un endroit précis. Elles reçoivent le prix Nobel de chimie 2020.",
    periode: 'reel',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 5,
    wagon_id: 2,
    nom: 'Rosetta et Philae : se poser sur une comète',
    annee: 2014,
    inventeurs: ['Agence spatiale européenne (ESA)'],
    description: 'Le 12 novembre 2014, le robot Philae, largué par la sonde européenne Rosetta, devient le premier engin à se poser sur une comète. Rosetta a ensuite accompagné la comète pendant deux ans.',
    periode: 'reel',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 6,
    wagon_id: 2,
    nom: 'La détection des ondes gravitationnelles',
    annee: 2015,
    inventeurs: ['Collaborations LIGO et Virgo', 'Rainer Weiss', 'Kip Thorne', 'Barry Barish'],
    description: 'Le 14 septembre 2015, les détecteurs LIGO captent pour la première fois des ondes gravitationnelles, produites par la fusion de deux trous noirs. Einstein les avait prédites un siècle plus tôt.',
    periode: 'reel',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2016-2020 (réel) ---
  {
    id: 7,
    wagon_id: 3,
    nom: "L'architecture Transformer",
    annee: 2017,
    inventeurs: ['Ashish Vaswani et 7 co-auteurs (Google)'],
    description: "L'article « Attention Is All You Need » présente le Transformer, une nouvelle façon de faire traiter le langage par une machine. Cette architecture est à la base de la plupart des grands modèles de langage actuels.",
    periode: 'reel',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 8,
    wagon_id: 3,
    nom: "La première image d'un trou noir",
    annee: 2019,
    inventeurs: ['Collaboration Event Horizon Telescope'],
    description: "Le 10 avril 2019, des chercheurs dévoilent la première image d'un trou noir, au centre de la galaxie M87. Des radiotélescopes du monde entier ont été combinés pour former un télescope virtuel de la taille de la Terre.",
    periode: 'reel',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 9,
    wagon_id: 3,
    nom: 'Les vaccins à ARN messager',
    annee: 2020,
    inventeurs: ['Katalin Karikó', 'Drew Weissman'],
    description: "Fin 2020, les premiers vaccins à ARN messager sont autorisés contre la Covid-19, moins d'un an après l'identification du virus. Ils reposent sur des recherches menées depuis les années 1990, récompensées par le prix Nobel de médecine 2023.",
    periode: 'reel',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2021-2026 (réel) ---
  {
    id: 10,
    wagon_id: 4,
    nom: 'Le télescope spatial James-Webb',
    annee: 2021,
    inventeurs: ['NASA', 'Agence spatiale européenne (ESA)', 'Agence spatiale canadienne'],
    description: "Lancé le 25 décembre 2021, le télescope James-Webb observe l'Univers en infrarouge, à 1,5 million de kilomètres de la Terre. Son miroir de 6,5 mètres lui permet de voir des galaxies très anciennes.",
    periode: 'reel',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 11,
    wagon_id: 4,
    nom: 'DART : dévier un astéroïde',
    annee: 2022,
    inventeurs: ['NASA', 'Johns Hopkins Applied Physics Laboratory'],
    description: "Le 26 septembre 2022, la sonde DART percute volontairement l'astéroïde Dimorphos et modifie sa trajectoire. C'est le premier test réussi de défense planétaire.",
    periode: 'reel',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 12,
    wagon_id: 4,
    nom: "L'ignition de la fusion nucléaire",
    annee: 2022,
    inventeurs: ['Lawrence Livermore National Laboratory'],
    description: "Le 5 décembre 2022, le National Ignition Facility (États-Unis) obtient pour la première fois une réaction de fusion qui produit plus d'énergie que celle apportée par les lasers au combustible.",
    periode: 'reel',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2027-2031 (imaginé : fiction, aucune source) ---
  {
    id: 13,
    wagon_id: 5,
    nom: 'La membrane solaire dessalinisante',
    annee: 2028,
    inventeurs: ["Coopérative internationale de recherche sur l'eau"],
    description: "Une simple toile posée au soleil transforme l'eau de mer en eau potable, sans électricité. Des villages côtiers du monde entier deviennent autonomes en eau.",
    periode: 'futur',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 14,
    wagon_id: 5,
    nom: 'Le traducteur de poche hors ligne',
    annee: 2029,
    inventeurs: ['Réseau de bibliothèques publiques européennes'],
    description: "Un petit appareil traduit en temps réel plus de 200 langues, sans connexion internet. Il devient l'outil préféré des voyageurs du tunnel sous la Manche.",
    periode: 'futur',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 15,
    wagon_id: 5,
    nom: 'Le béton qui respire',
    annee: 2031,
    inventeurs: ['Alliance des écoles de génie civil'],
    description: "Ce béton absorbe le CO₂ de l'air pendant toute sa vie. Chaque nouveau bâtiment aide à nettoyer l'atmosphère au lieu de la polluer.",
    periode: 'futur',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2032-2036 (imaginé : fiction, aucune source) ---
  {
    id: 16,
    wagon_id: 6,
    nom: 'Le vaccin universel contre la grippe',
    annee: 2032,
    inventeurs: ['Consortium mondial de santé publique'],
    description: 'Une seule injection protège contre toutes les grippes, y compris les nouvelles. Les épidémies saisonnières deviennent un souvenir.',
    periode: 'futur',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 17,
    wagon_id: 6,
    nom: 'La batterie en algues',
    annee: 2034,
    inventeurs: ["Laboratoires citoyens de l'énergie"],
    description: "Fabriquée à partir d'algues cultivées, cette batterie se recycle entièrement en engrais. Les vieilles piles nourrissent les potagers.",
    periode: 'futur',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 18,
    wagon_id: 6,
    nom: 'La base lunaire internationale',
    annee: 2036,
    inventeurs: ['Agences spatiales du monde entier'],
    description: 'Une station permanente ouvre sur la Lune, partagée par tous les pays. Des écoles y envoient des expériences conçues par leurs élèves.',
    periode: 'futur',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2037-2041 (imaginé : fiction, aucune source) ---
  {
    id: 19,
    wagon_id: 7,
    nom: 'Le plastique qui se composte en 30 jours',
    annee: 2038,
    inventeurs: ['Réseau européen de chimie verte'],
    description: "Aussi solide que le plastique d'avant, il disparaît en un mois dans un composteur. Les océans commencent enfin à se vider de leurs déchets.",
    periode: 'futur',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 20,
    wagon_id: 7,
    nom: 'La première centrale à fusion sur le réseau',
    annee: 2040,
    inventeurs: ['Coopération internationale pour la fusion'],
    description: "Pour la première fois, l'électricité d'une centrale à fusion arrive dans les foyers. Une énergie abondante, sans CO₂ et presque sans déchets.",
    periode: 'futur',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 21,
    wagon_id: 7,
    nom: 'Les récifs coralliens régénérés',
    annee: 2041,
    inventeurs: ['Observatoires marins du Pacifique'],
    description: 'Des coraux plus résistants à la chaleur repeuplent les récifs abîmés. Les poissons reviennent, et avec eux les pêcheurs locaux.',
    periode: 'futur',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
  // --- Wagon 2042-2046 (imaginé : fiction, aucune source) ---
  {
    id: 22,
    wagon_id: 8,
    nom: "L'œil artificiel",
    annee: 2043,
    inventeurs: ['Hôpitaux universitaires associés'],
    description: 'Une petite caméra reliée au cerveau rend la vue aux personnes aveugles. Elle est remboursée partout dans le monde.',
    periode: 'futur',
    modele_path: null,
    position_x: -5,
    position_y: 0,
    position_z: -1.6,
  },
  {
    id: 23,
    wagon_id: 8,
    nom: 'Le train à lévitation intercontinental',
    annee: 2044,
    inventeurs: ['Union ferroviaire mondiale'],
    description: "Un train flotte au-dessus des rails grâce à des aimants et relie Lisbonne à Pékin en une journée. Le voyage devient aussi rapide que l'avion, sans le bruit.",
    periode: 'futur',
    modele_path: null,
    position_x: 0,
    position_y: 0,
    position_z: 1.6,
  },
  {
    id: 24,
    wagon_id: 8,
    nom: 'Le Musée-Train des réussites',
    annee: 2046,
    inventeurs: ["Des équipes de la Nuit de l'Info"],
    description: 'Un musée en forme de train, ouvert à tous, qui raconte quarante ans de réussites humaines. Vous êtes à bord !',
    periode: 'futur',
    modele_path: null,
    position_x: 5,
    position_y: 0,
    position_z: -1.6,
  },
]

// Table "sources" (objet_id = l'objet concerné). Les objets imaginés n'en ont aucune.
export const sources = [
  {
    id: 1,
    objet_id: 1,
    title: 'Cellule souche pluripotente induite — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Cellule_souche_pluripotente_induite',
  },
  {
    id: 2,
    objet_id: 2,
    title: 'Grand collisionneur de hadrons — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Grand_collisionneur_de_hadrons',
  },
  {
    id: 3,
    objet_id: 3,
    title: 'Kepler (télescope spatial) — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Kepler_(t%C3%A9lescope_spatial)',
  },
  {
    id: 4,
    objet_id: 4,
    title: 'Emmanuelle Charpentier — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Emmanuelle_Charpentier',
  },
  {
    id: 5,
    objet_id: 4,
    title: 'Jennifer Doudna — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Jennifer_Doudna',
  },
  {
    id: 6,
    objet_id: 5,
    title: 'Rosetta (sonde spatiale) — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Rosetta_(sonde_spatiale)',
  },
  {
    id: 7,
    objet_id: 6,
    title: 'Onde gravitationnelle — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Onde_gravitationnelle',
  },
  {
    id: 8,
    objet_id: 6,
    title: 'Observation of Gravitational Waves from a Binary Black Hole Merger — arXiv',
    url: 'https://arxiv.org/abs/1602.03837',
  },
  {
    id: 9,
    objet_id: 7,
    title: 'Attention Is All You Need — arXiv',
    url: 'https://arxiv.org/abs/1706.03762',
  },
  {
    id: 10,
    objet_id: 8,
    title: 'Event Horizon Telescope — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Event_Horizon_Telescope',
  },
  {
    id: 11,
    objet_id: 9,
    title: 'Vaccin à ARN — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Vaccin_%C3%A0_ARN',
  },
  {
    id: 12,
    objet_id: 9,
    title: 'Katalin Karikó — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Katalin_Karik%C3%B3',
  },
  {
    id: 13,
    objet_id: 10,
    title: 'James Webb Space Telescope — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/James_Webb_Space_Telescope',
  },
  {
    id: 14,
    objet_id: 11,
    title: 'Double Asteroid Redirection Test — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Double_Asteroid_Redirection_Test',
  },
  {
    id: 15,
    objet_id: 12,
    title: 'National Ignition Facility — Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/National_Ignition_Facility',
  },
]
