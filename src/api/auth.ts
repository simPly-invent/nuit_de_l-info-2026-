// Auth de l'API : Supabase Auth + session dans des cookies httpOnly.
//
// - access token  (≈ 1 h)  → cookie `sb-access-token`
// - refresh token (30 j)   → cookie `sb-refresh-token`
// Quand l'access token expire, getSession() le renouvelle avec le refresh token
// et renvoie les nouveaux cookies à poser sur la réponse.

import type { IncomingMessage } from 'node:http'
import { createClient, type Session, type User } from '@supabase/supabase-js'
import { supabase } from '../backend/db/client'
import {
  createProfile,
  getProfileById,
  isUsernameTaken,
  normalizeUsername,
  UsernameTakenError,
  type Profile,
} from '../backend/db/users'
import { HttpError, parseCookies, serializeCookie } from './http'

const ACCESS_COOKIE = 'sb-access-token'
const REFRESH_COOKIE = 'sb-refresh-token'
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30 // 30 jours

export type AuthResult = {
  user: User
  profile: Profile | null
  /** Cookies à poser sur la réponse (session créée ou renouvelée), peut être vide. */
  cookies: string[]
}

/**
 * Client « public » (clé anon) créé à chaque appel, sans session persistée :
 * on ne connecte JAMAIS le client service_role partagé, sinon tous les appels
 * suivants s'exécuteraient au nom de l'utilisateur connecté.
 */
function publicClient() {
  const url = process.env.SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY
  if (!url || !anonKey) throw new Error('SUPABASE_URL ou SUPABASE_ANON_KEY manquant dans le .env')
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

function sessionCookies(session: Session): string[] {
  return [
    serializeCookie(ACCESS_COOKIE, session.access_token, session.expires_in),
    serializeCookie(REFRESH_COOKIE, session.refresh_token, REFRESH_MAX_AGE),
  ]
}

export function clearSessionCookies(): string[] {
  return [serializeCookie(ACCESS_COOKIE, '', 0), serializeCookie(REFRESH_COOKIE, '', 0)]
}

// ── Actions ─────────────────────────────────────────────────────────────────

/** Vérifie email + mot de passe et ouvre une session. */
export async function login(email: string, password: string): Promise<AuthResult> {
  const { data, error } = await publicClient().auth.signInWithPassword({ email: email.trim(), password })
  // Message volontairement vague : ne pas révéler si l'email existe
  if (error || !data.session) throw new HttpError(401, 'Email ou mot de passe incorrect')
  return {
    user: data.user,
    profile: await getProfileById(data.user.id),
    cookies: sessionCookies(data.session),
  }
}

/** Crée le compte (Supabase Auth) + le profil, puis connecte l'utilisateur. */
export async function register(email: string, password: string, username: string): Promise<AuthResult> {
  const cleanUsername = normalizeUsername(username)
  if (password.length < 8) throw new HttpError(400, 'Mot de passe trop court (8 caractères minimum)')
  if (await isUsernameTaken(cleanUsername)) throw new UsernameTakenError()

  // email_confirm: true → pas d'email de confirmation (choix hackathon)
  const { data, error } = await supabase.auth.admin.createUser({
    email: email.trim(),
    password,
    email_confirm: true,
  })
  if (error) {
    const taken = /already|registered|exists/i.test(error.message)
    throw new HttpError(taken ? 409 : 400, taken ? 'Cet email est déjà utilisé' : error.message)
  }

  try {
    await createProfile({ id: data.user.id, username: cleanUsername })
  } catch (e) {
    // Pas de compte sans profil : on annule la création du compte
    await supabase.auth.admin.deleteUser(data.user.id)
    throw e
  }

  return login(email, password)
}

/** Révoque la session côté Supabase et efface les cookies. */
export async function logout(req: IncomingMessage): Promise<string[]> {
  const accessToken = parseCookies(req.headers.cookie)[ACCESS_COOKIE]
  if (accessToken) {
    // Invalide les refresh tokens de cette session ; on ignore l'erreur si déjà expirée
    await supabase.auth.admin.signOut(accessToken, 'local').catch(() => {})
  }
  return clearSessionCookies()
}

// ── Lecture de la session ───────────────────────────────────────────────────

/** Utilisateur connecté d'après les cookies, ou null. Renouvelle la session si besoin. */
export async function getSession(req: IncomingMessage): Promise<AuthResult | null> {
  const cookies = parseCookies(req.headers.cookie)
  const accessToken = cookies[ACCESS_COOKIE]
  const refreshToken = cookies[REFRESH_COOKIE]

  if (accessToken) {
    const { data, error } = await supabase.auth.getUser(accessToken)
    if (!error && data.user) {
      return { user: data.user, profile: await getProfileById(data.user.id), cookies: [] }
    }
  }

  if (refreshToken) {
    const { data, error } = await publicClient().auth.refreshSession({ refresh_token: refreshToken })
    if (!error && data.session && data.user) {
      return {
        user: data.user,
        profile: await getProfileById(data.user.id),
        cookies: sessionCookies(data.session),
      }
    }
  }

  return null
}

/** Comme getSession, mais lève une 401 si personne n'est connecté. */
export async function requireUser(req: IncomingMessage): Promise<AuthResult> {
  const session = await getSession(req)
  if (!session) throw new HttpError(401, 'Non connecté')
  return session
}

/** Lève une 403 si l'utilisateur connecté n'est ni le propriétaire ni admin. */
export function requireOwnerOrAdmin(auth: AuthResult, ownerId: string) {
  if (auth.user.id !== ownerId && auth.profile?.role !== 'admin') {
    throw new HttpError(403, 'Action non autorisée')
  }
}

/** Données renvoyées au front : jamais les tokens. */
export function publicUser(auth: AuthResult) {
  return { id: auth.user.id, email: auth.user.email, profile: auth.profile }
}
