// Toutes les données du site passent par ce fichier (lecture seule).
// Les composants ne voient que le format renvoyé par ces 3 fonctions.

import { supabase } from './supabase.js'
import * as mock from './mock.js'

// true = fausses données de mock.js, false = base Supabase (voir .env)
const USE_MOCK = false

// Le même conducteur (modèle Blender) dans tous les wagons
const CHEMIN_CONDUCTEUR = 'conducteur.glb'

/** [{ id, debut, fin, titre, periode }], dans l'ordre du train */
export function getWagons() {
  return enMemoire('wagons', async () => {
    let reponse
    if (USE_MOCK) {
      reponse = await mock.selectWagons()
    } else {
      reponse = await lireSupabase().from('wagons').select('id, debut, fin, titre, periode, ordre').order('ordre')
    }
    return verifier(reponse).map(convertirWagon)
  })
}

/** { id, debut, fin, titre, periode, modele, conducteur, objets: [{ id, nom, annee, modele, position }] } */
export function getWagon(id) {
  return enMemoire(`wagon-${id}`, async () => {
    let reponse
    if (USE_MOCK) {
      reponse = await mock.selectWagonAvecObjets(id)
    } else {
      reponse = await lireSupabase()
        .from('wagons')
        .select('id, debut, fin, titre, periode, modele_path, objets(id, nom, annee, modele_path, position_x, position_y, position_z)')
        .eq('id', id)
        .order('annee', { referencedTable: 'objets' })
        .single() // erreur si le wagon n'existe pas
    }
    const ligne = verifier(reponse)
    return {
      ...convertirWagon(ligne),
      modele: urlModele(ligne.modele_path),
      conducteur: urlModele(CHEMIN_CONDUCTEUR),
      objets: (ligne.objets || []).map(convertirObjetExpose),
    }
  })
}

/** { id, nom, annee, periode, description, image: { url, credit, page } ou null, sources: [{ title, url }] } */
export async function getObjet(id) {
  let reponse
  if (USE_MOCK) {
    reponse = await mock.selectObjetAvecSources(id)
  } else {
    // "*" et pas la liste des colonnes : tant que les colonnes image n'existent pas
    // en base (objets_images.sql pas encore lancé), le billet marche quand même, sans image
    reponse = await lireSupabase().from('objets').select('*, sources(title, url)').eq('id', id).single()
  }
  const ligne = verifier(reponse)
  return {
    id: ligne.id,
    nom: ligne.nom,
    annee: ligne.annee,
    periode: ligne.periode,
    description: ligne.description,
    image: convertirImage(ligne),
    sources: (ligne.sources || []).map((source) => ({ title: source.title, url: source.url })),
  }
}

// --- Conversions : colonnes Supabase → format des composants ---

function convertirWagon(ligne) {
  return { id: ligne.id, debut: ligne.debut, fin: ligne.fin, titre: ligne.titre, periode: ligne.periode }
}

function convertirObjetExpose(ligne) {
  return {
    id: ligne.id,
    nom: ligne.nom,
    annee: ligne.annee,
    modele: urlModele(ligne.modele_path),
    position: [ligne.position_x ?? 0, ligne.position_y ?? 0, ligne.position_z ?? 0],
  }
}

// Pas d'image sans son crédit : la licence des images (Wikimedia Commons) oblige à l'afficher
function convertirImage(ligne) {
  if (!ligne.image_url || !ligne.image_credit) return null
  return { url: ligne.image_url, credit: ligne.image_credit, page: ligne.image_source_url || null }
}

// Chemin dans le bucket "modeles" → adresse publique du .glb (null = forme de secours)
function urlModele(chemin) {
  if (!chemin) return null
  if (USE_MOCK) return `${import.meta.env.BASE_URL}modeles/${chemin}` // en mock, le dossier public/modeles/ joue le rôle du bucket
  return lireSupabase().storage.from('modeles').getPublicUrl(chemin).data.publicUrl
}

// --- Outils ---

// Réponses déjà demandées (clé → promesse) : un wagon préchargé s'ouvre sans attendre le serveur.
// Gardées jusqu'au rechargement de la page.
const dejaDemande = new Map()

function enMemoire(cle, charger) {
  if (!dejaDemande.has(cle)) {
    const promesse = charger()
    promesse.catch(() => dejaDemande.delete(cle)) // en cas d'erreur, on redemandera (bouton « Réessayer »)
    dejaDemande.set(cle, promesse)
  }
  return dejaDemande.get(cle)
}

// Supabase renvoie { data, error } : si error est rempli, la page affichera son état d'erreur
function verifier(reponse) {
  if (reponse.error) throw new Error(`Erreur Supabase : ${reponse.error.message}`)
  return reponse.data
}

function lireSupabase() {
  if (!supabase) {
    throw new Error("Supabase n'est pas configuré : remplis VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans .env")
  }
  return supabase
}
