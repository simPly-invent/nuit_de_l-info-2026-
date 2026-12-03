// sources.ts — liste des inventions RÉELLES (2006-2026) à importer
//
// Une seule source pour l'instant : Wikipédia en français (texte sous licence CC BY-SA).
// Pour chaque invention, l'ingestion récupère sur Wikipédia :
//   - la description (premières phrases de l'article)
//   - l'image principale, seulement si sa licence est libre (voir parser.ts)
//   - l'URL de l'article, enregistrée dans la table `sources`
//
// Écrits ici à la main (à vérifier) : nom affiché, année, inventeurs.
// Ne jamais ajouter une invention sans article Wikipédia qui la documente.
// Les wagons futurs (2027-2046) sont de la fiction : ils ne passent pas par ici.

export const WIKIPEDIA_LANG = 'fr'

export type InventionSource = {
  nom: string // nom affiché dans le musée (sert aussi à retrouver l'objet en DB)
  annee: number
  inventeurs: string[]
  wikipedia: string // titre exact de l'article fr.wikipedia.org
}

export type WagonSource = {
  ordre: number // place dans le train (1 = 2006-2010)
  debut: number
  fin: number
  titre: string // utilisé seulement si le wagon n'existe pas encore en DB
  inventions: InventionSource[] // 3 max : une par emplacement du wagon
}

export const WAGONS: WagonSource[] = [
  {
    ordre: 1,
    debut: 2006,
    fin: 2010,
    titre: "De l'infiniment petit à l'infiniment grand",
    inventions: [
      {
        nom: 'Le Grand collisionneur de hadrons (LHC)',
        annee: 2008,
        inventeurs: ['CERN'],
        wikipedia: 'Grand collisionneur de hadrons',
      },
      {
        nom: 'Les cellules souches pluripotentes induites',
        annee: 2006,
        inventeurs: ['Shinya Yamanaka', 'Kazutoshi Takahashi'],
        wikipedia: 'Cellule souche pluripotente induite',
      },
      {
        nom: 'Le télescope spatial Kepler',
        annee: 2009,
        inventeurs: ['NASA'],
        wikipedia: 'Kepler (télescope spatial)',
      },
    ],
  },
  {
    ordre: 2,
    debut: 2011,
    fin: 2015,
    titre: "Lire le vivant, écouter l'Univers",
    inventions: [
      {
        nom: "CRISPR-Cas9, les ciseaux de l'ADN",
        annee: 2012,
        inventeurs: ['Emmanuelle Charpentier', 'Jennifer Doudna'],
        wikipedia: 'Cas9',
      },
      {
        nom: 'La découverte du boson de Higgs',
        annee: 2012,
        inventeurs: ['CERN', 'Expériences ATLAS et CMS'],
        wikipedia: 'Boson de Higgs',
      },
      {
        nom: 'La première détection des ondes gravitationnelles',
        annee: 2015,
        inventeurs: ['Collaboration LIGO', 'Collaboration Virgo'],
        wikipedia: 'GW150914',
      },
    ],
  },
  {
    ordre: 3,
    debut: 2016,
    fin: 2020,
    titre: "Voir l'invisible",
    inventions: [
      {
        nom: 'AlphaGo, la machine qui joue au go',
        annee: 2016,
        inventeurs: ['DeepMind'],
        wikipedia: 'AlphaGo',
      },
      {
        nom: "La première image d'un trou noir",
        annee: 2019,
        inventeurs: ['Event Horizon Telescope'],
        wikipedia: 'Event Horizon Telescope',
      },
      {
        nom: 'Les vaccins à ARN messager',
        annee: 2020,
        inventeurs: ['Katalin Karikó', 'Drew Weissman'],
        wikipedia: 'Vaccin à ARN',
      },
    ],
  },
  {
    ordre: 4,
    debut: 2021,
    fin: 2025,
    titre: "Regarder plus loin, penser autrement",
    inventions: [
      {
        nom: 'Le télescope spatial James-Webb',
        annee: 2021,
        inventeurs: ['NASA', 'ESA', 'Agence spatiale canadienne'],
        wikipedia: 'James Webb (télescope spatial)',
      },
      {
        nom: 'ChatGPT',
        annee: 2022,
        inventeurs: ['OpenAI'],
        wikipedia: 'ChatGPT',
      },
      {
        nom: 'La première ignition par fusion nucléaire',
        annee: 2022,
        inventeurs: ['National Ignition Facility'],
        wikipedia: 'National Ignition Facility',
      },
    ],
  },
]

/** Emplacements des 3 objets dans un wagon, le long des parois (voir SUPABASE.md). */
export const POSITIONS: [number, number, number][] = [
  [-5, 0, -1.6],
  [0, 0, 1.6],
  [5, 0, -1.6],
]
