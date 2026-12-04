// Toutes les données du site passent par ce fichier.
// Le musée (wagons, objets, sources) est lu dans Supabase, en lecture seule.
// La connexion passe par l'API du back (serveur Node de l'équipe, npm run api) : voir en bas du fichier.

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
      objets: placerObjets((ligne.objets || []).map(convertirObjetExpose)),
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

// --- Connexion : API du back (npm run api) ---
// L'API décrit elle-même ses formulaires (titre, champs, bouton, liens) : le front ne fait que les afficher.
// Session dans des cookies httpOnly posés par l'API : credentials 'include' pour les envoyer.

const API_BACK = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

async function appelerApi(chemin, options = {}) {
  if (!chemin.startsWith('/')) throw new Error(`Adresse d'API invalide : ${chemin}`) // jamais ailleurs que sur l'API
  let reponse
  try {
    reponse = await fetch(API_BACK + chemin, { credentials: 'include', ...options })
  } catch {
    throw new Error("Le serveur de connexion ne répond pas. Il faut lancer l'API (npm run api).")
  }
  const corps = await reponse.json().catch(() => ({}))
  if (!reponse.ok) {
    const erreur = new Error(corps.error || `Erreur ${reponse.status}`) // l'API renvoie toujours { error: "message" }
    erreur.status = reponse.status
    throw erreur
  }
  return corps
}

/** { title, submit: { label, action }, fields: [{ name, type, label, required, autocomplete, hint… }], links: [{ label, form }] } */
export function getFormulaire(chemin = '/auth/form/login') {
  return appelerApi(chemin)
}

/** Envoie les champs du formulaire à son action (connexion ou inscription) → { id, email, profile } */
export function envoyerFormulaire(action, valeurs) {
  return appelerApi(action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(valeurs),
  })
}

// Sans adresse d'API (site en ligne sans back), on ne l'appelle pas : personne n'est connecté
const API_CONFIGUREE = Boolean(import.meta.env.VITE_API_URL) || import.meta.env.DEV

/** L'utilisateur connecté { id, email, profile: { username… } }, ou null */
export async function getUtilisateur() {
  if (!API_CONFIGUREE) return null
  try {
    return await appelerApi('/auth/me')
  } catch (e) {
    if (e.status === 401) return null
    throw e
  }
}

export function seDeconnecter() {
  return appelerApi('/auth/logout', { method: 'POST' })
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
    // null si la base ne donne pas de place à l'objet : placerObjets lui en trouve une
    position: ligne.position_x == null || ligne.position_z == null ? null : [ligne.position_x, ligne.position_y ?? 0, ligne.position_z],
  }
}

// Places des piédestaux le long des parois (x de -7,5 à 7,5 m, entre les portes ; z = ±1,6 m, contre les murs),
// dans l'ordre où on les remplit : en alternant les côtés, puis les places restantes.
const PLACES = [-7.5, -5, -2.5, 0, 2.5, 5, 7.5].flatMap((x, i) => [
  { x, z: i % 2 ? 1.6 : -1.6, rang: i },
  { x, z: i % 2 ? -1.6 : 1.6, rang: i + 7 },
]).sort((a, b) => a.rang - b.rang)
const ECART_MIN = 1.2 // m entre deux piédestaux (une colonne fait 62 cm de large)

/**
 * Donne une place à chaque objet : il garde celle de la base si elle est libre ; sans place,
 * ou posé sur un autre objet, il prend la première place libre contre une paroi.
 */
function placerObjets(objets) {
  const prises = []
  const libre = ([x, , z]) => prises.every(([px, , pz]) => Math.hypot(px - x, pz - z) >= ECART_MIN)
  const sansPlace = []
  for (const objet of objets) {
    if (objet.position && libre(objet.position)) prises.push(objet.position)
    else sansPlace.push(objet)
  }
  for (const objet of sansPlace) {
    const place = PLACES.find((p) => libre([p.x, 0, p.z]))
    if (!place) {
      console.warn(`Plus de place dans le wagon pour : ${objet.nom}`)
      objet.position = objet.position || [0, 0, 1.6]
      continue
    }
    objet.position = [place.x, 0, place.z]
    prises.push(objet.position)
  }
  return objets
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
