// users.ts — accès à la table `profiles`
// Les comptes (email, mot de passe) sont dans auth.users, gérés par Supabase Auth.
// `profiles` contient les données publiques, liées par id = auth.users.id.
// Table + RLS : voir profiles.sql (à exécuter dans l'éditeur SQL Supabase).
//
// ⚠️ Utilise la clé service_role (ignore le RLS) : ne jamais importer côté frontend,
// et vérifier côté API que l'utilisateur connecté agit bien sur SON profil.

import { supabase } from './client'

// ── Types ───────────────────────────────────────────────────────────────────

export type Role = 'user' | 'admin'

export type Profile = {
  id: string
  username: string
  avatar_url: string | null
  role: Role
  created_at: string
  updated_at: string
}

export type NewProfile = Pick<Profile, 'id' | 'username'>
export type ProfileUpdate = Partial<Pick<Profile, 'username' | 'avatar_url'>>

// ── Erreurs ─────────────────────────────────────────────────────────────────

export class UsernameTakenError extends Error {
  constructor() {
    super('Ce pseudo est déjà pris')
    this.name = 'UsernameTakenError'
  }
}

export class InvalidUsernameError extends Error {
  constructor() {
    super('Pseudo invalide : 3 à 30 caractères, lettres, chiffres, _ ou -')
    this.name = 'InvalidUsernameError'
  }
}

const UNIQUE_VIOLATION = '23505'
const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,30}$/

/** Nettoie et valide un pseudo, lève InvalidUsernameError sinon. */
export function normalizeUsername(username: string): string {
  const clean = username.trim()
  if (!USERNAME_REGEX.test(clean)) throw new InvalidUsernameError()
  return clean
}

/** Traduit une erreur Supabase sans exposer de détails sensibles. */
function toError(error: { code?: string; message: string }): Error {
  if (error.code === UNIQUE_VIOLATION) {
    // profiles_username_key = pseudo pris ; profiles_pkey = ce compte a déjà un profil
    if (error.message.includes('username')) return new UsernameTakenError()
    return new Error('Ce compte a déjà un profil')
  }
  return new Error(`Erreur base de données (profiles) : ${error.message}`)
}

// ── Lecture ─────────────────────────────────────────────────────────────────

/** Profil par id, ou null s'il n'existe pas. */
export async function getProfileById(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw toError(error)
  return data as Profile | null
}

/** Profil par pseudo, ou null s'il n'existe pas. */
export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username.trim())
    .maybeSingle()
  if (error) throw toError(error)
  return data as Profile | null
}

/** true si le pseudo est déjà utilisé (pour valider l'inscription). */
export async function isUsernameTaken(username: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username.trim())
    .limit(1)
  if (error) throw toError(error)
  return (data ?? []).length > 0
}

/** Liste paginée des profils, du plus récent au plus ancien. */
export async function listProfiles(limit = 20, offset = 0): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)
  if (error) throw toError(error)
  return (data ?? []) as Profile[]
}

// ── Écriture ────────────────────────────────────────────────────────────────

/** Crée le profil d'un compte qui vient d'être créé via Supabase Auth. */
export async function createProfile({ id, username }: NewProfile): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .insert({ id, username: normalizeUsername(username) })
    .select()
    .single()
  if (error) throw toError(error)
  return data as Profile
}

/** Modifie le pseudo et/ou l'avatar. Renvoie null si le profil n'existe pas. */
export async function updateProfile(id: string, changes: ProfileUpdate): Promise<Profile | null> {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (changes.username !== undefined) patch.username = normalizeUsername(changes.username)
  if (changes.avatar_url !== undefined) patch.avatar_url = changes.avatar_url

  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', id)
    .select()
    .maybeSingle()
  if (error) throw toError(error)
  return data as Profile | null
}

/**
 * Supprime le compte et son profil.
 * On supprime le compte auth.users : le profil part avec (on delete cascade).
 */
export async function deleteProfile(id: string): Promise<void> {
  const { error } = await supabase.auth.admin.deleteUser(id)
  if (error) throw new Error(`Suppression du compte impossible : ${error.message}`)
}
