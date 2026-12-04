// Toutes les routes de l'API. Utilisé par server.ts (vraie API) et test/server.ts (page de test).

import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  deleteProfile,
  getPageBySlug,
  getProfileById,
  getProfileByUsername,
  InvalidUsernameError,
  isUsernameTaken,
  listPages,
  listProfiles,
  updateProfile,
  UsernameTakenError,
} from '../backend/db'
import {
  clearSessionCookies,
  getSession,
  login,
  logout,
  publicUser,
  register,
  requireOwnerOrAdmin,
  requireUser,
} from './auth'
import { HttpError, readJson, requireString, send } from './http'
import { streamPage } from './stream'

type Reply = { status: number; body: unknown; cookies?: string[] }
type Handler = (req: IncomingMessage, params: string[], url: URL) => Promise<Reply>

const STREAM_REQUIRE_AUTH = process.env.STREAM_REQUIRE_AUTH === 'true'

const UUID = '([0-9a-f-]{36})'
const SLUG = '([^/]+)'

function pagination(url: URL) {
  const limit = Math.min(Number(url.searchParams.get('limit') ?? 20) || 20, 100)
  const offset = Math.max(Number(url.searchParams.get('offset') ?? 0) || 0, 0)
  return { limit, offset }
}

// ── Formulaires fournis par l'API (le front ne fait que les afficher) ───────

const FORMS = {
  login: {
    title: 'Connexion',
    submit: { label: 'Se connecter', method: 'POST', action: '/auth/login' },
    fields: [
      { name: 'email', type: 'email', label: 'Email', required: true, autocomplete: 'email' },
      { name: 'password', type: 'password', label: 'Mot de passe', required: true, autocomplete: 'current-password' },
    ],
    links: [{ label: 'Pas encore de compte ? Inscription', form: '/auth/form/register' }],
  },
  register: {
    title: 'Inscription',
    submit: { label: 'Créer mon compte', method: 'POST', action: '/auth/register' },
    fields: [
      { name: 'email', type: 'email', label: 'Email', required: true, autocomplete: 'email' },
      {
        name: 'username', type: 'text', label: 'Pseudo', required: true,
        minLength: 3, maxLength: 30, pattern: '^[a-zA-Z0-9_\\-]{3,30}$',
        hint: '3 à 30 caractères : lettres, chiffres, _ ou -',
      },
      {
        name: 'password', type: 'password', label: 'Mot de passe', required: true,
        minLength: 8, autocomplete: 'new-password', hint: '8 caractères minimum',
      },
    ],
    links: [{ label: 'Déjà un compte ? Connexion', form: '/auth/form/login' }],
  },
}

// ── Routes JSON ─────────────────────────────────────────────────────────────

const routes: Array<[string, RegExp, Handler]> = [
  ['GET', /^\/health$/, async () => ({ status: 200, body: { ok: true } })],

  // Auth
  ['GET', /^\/auth\/form\/(login|register)$/, async (_req, [name]) => {
    return { status: 200, body: FORMS[name as keyof typeof FORMS] }
  }],

  ['POST', /^\/auth\/register$/, async (req) => {
    const body = await readJson(req)
    const auth = await register(
      requireString(body, 'email'),
      requireString(body, 'password'),
      requireString(body, 'username'),
    )
    return { status: 201, body: publicUser(auth), cookies: auth.cookies }
  }],

  ['POST', /^\/auth\/login$/, async (req) => {
    const body = await readJson(req)
    const auth = await login(requireString(body, 'email'), requireString(body, 'password'))
    return { status: 200, body: publicUser(auth), cookies: auth.cookies }
  }],

  ['POST', /^\/auth\/logout$/, async (req) => {
    return { status: 200, body: { loggedOut: true }, cookies: await logout(req) }
  }],

  ['GET', /^\/auth\/me$/, async (req) => {
    const auth = await getSession(req)
    if (!auth) return { status: 401, body: { error: 'Non connecté' }, cookies: clearSessionCookies() }
    return { status: 200, body: publicUser(auth), cookies: auth.cookies }
  }],

  // Pages (lecture publique) — le contenu passe par le stream
  ['GET', /^\/pages$/, async (_req, _p, url) => {
    const { limit, offset } = pagination(url)
    return { status: 200, body: await listPages(limit, offset) }
  }],

  ['GET', new RegExp(`^/pages/${SLUG}$`), async (_req, [slug]) => {
    const page = await getPageBySlug(slug)
    if (!page) throw new HttpError(404, 'Page introuvable')
    return { status: 200, body: page }
  }],

  // Profils (lecture publique)
  ['GET', /^\/api\/users$/, async (_req, _p, url) => {
    const { limit, offset } = pagination(url)
    return { status: 200, body: await listProfiles(limit, offset) }
  }],

  ['GET', /^\/api\/username-taken\/([^/]+)$/, async (_req, [name]) => {
    return { status: 200, body: { username: name, taken: await isUsernameTaken(name) } }
  }],

  ['GET', /^\/api\/users\/by-username\/([^/]+)$/, async (_req, [name]) => {
    const profile = await getProfileByUsername(name)
    if (!profile) throw new HttpError(404, 'Profil introuvable')
    return { status: 200, body: profile }
  }],

  ['GET', new RegExp(`^/api/users/${UUID}$`), async (_req, [id]) => {
    const profile = await getProfileById(id)
    if (!profile) throw new HttpError(404, 'Profil introuvable')
    return { status: 200, body: profile }
  }],

  // Profils (écriture : connecté + propriétaire ou admin)
  ['PATCH', new RegExp(`^/api/users/${UUID}$`), async (req, [id]) => {
    const auth = await requireUser(req)
    requireOwnerOrAdmin(auth, id)
    const body = await readJson(req)
    const changes: { username?: string; avatar_url?: string | null } = {}
    if (typeof body.username === 'string') changes.username = body.username
    if (typeof body.avatar_url === 'string' || body.avatar_url === null) changes.avatar_url = body.avatar_url
    const profile = await updateProfile(id, changes)
    if (!profile) throw new HttpError(404, 'Profil introuvable')
    return { status: 200, body: profile, cookies: auth.cookies }
  }],

  ['DELETE', new RegExp(`^/api/users/${UUID}$`), async (req, [id]) => {
    const auth = await requireUser(req)
    requireOwnerOrAdmin(auth, id)
    await deleteProfile(id)
    const cookies = auth.user.id === id ? clearSessionCookies() : auth.cookies
    return { status: 200, body: { deleted: id }, cookies }
  }],
]

// ── CORS (front servi sur une autre origine, ex. http://localhost:5173) ─────

const ALLOWED_ORIGINS = (process.env.FRONTEND_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

function corsHeaders(req: IncomingMessage): Record<string, string> {
  const origin = req.headers.origin
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true', // nécessaire pour envoyer les cookies
    Vary: 'Origin',
  }
}

// ── Point d'entrée ──────────────────────────────────────────────────────────

/** Traite une requête de l'API. Renvoie false si aucune route ne correspond. */
export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const method = req.method ?? 'GET'
  const cors = corsHeaders(req)
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v)

  try {
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600',
      })
      res.end()
      return true
    }

    // Stream SSE — public, sauf si STREAM_REQUIRE_AUTH=true dans le .env
    const stream = method === 'GET' && url.pathname.match(new RegExp(`^/pages/${SLUG}/stream$`))
    if (stream) {
      let cookies: string[] = []
      if (STREAM_REQUIRE_AUTH) cookies = (await requireUser(req)).cookies
      await streamPage(req, res, decodeURIComponent(stream[1]), cookies.length ? { 'Set-Cookie': cookies } : {})
      return true
    }

    for (const [m, pattern, handler] of routes) {
      const match = method === m && url.pathname.match(pattern)
      if (match) {
        const params = match.slice(1).map(decodeURIComponent)
        const { status, body, cookies } = await handler(req, params, url)
        send(res, status, body, cookies)
        return true
      }
    }
    return false
  } catch (e) {
    const err = e as Error
    const status =
      e instanceof HttpError ? e.status
      : e instanceof InvalidUsernameError ? 400
      : e instanceof UsernameTakenError ? 409
      : 500
    if (status === 500) console.error(err)
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'Erreur serveur' : err.message })
    else res.end()
    return true
  }
}

/** Réponse 404 JSON standard. */
export function notFound(req: IncomingMessage, res: ServerResponse) {
  send(res, 404, { error: `Route inconnue : ${req.method} ${req.url}` })
}
