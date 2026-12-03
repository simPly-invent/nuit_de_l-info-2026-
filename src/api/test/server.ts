// Serveur de TEST (auth + profiles) — base de départ pour la vraie API.
// Lancer : npx tsx src/api/test/server.ts   puis ouvrir http://localhost:3001
//
// ⚠️ Utilise la clé service_role : écoute uniquement sur localhost.

import { createServer, type IncomingMessage } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  deleteProfile,
  getProfileById,
  getProfileByUsername,
  InvalidUsernameError,
  isUsernameTaken,
  listProfiles,
  updateProfile,
  UsernameTakenError,
} from '../../backend/db/users'
import {
  clearSessionCookies,
  getSession,
  login,
  logout,
  publicUser,
  register,
  requireOwnerOrAdmin,
  requireUser,
} from '../auth'
import { HttpError, readJson, requireString, send } from '../http'

const PORT = Number(process.env.TEST_PORT ?? 3001)
const HOST = '127.0.0.1'

type Reply = { status: number; body: unknown; cookies?: string[] }
type Handler = (req: IncomingMessage, params: string[], url: URL) => Promise<Reply>

const UUID = '([0-9a-f-]{36})'

const routes: Array<[string, RegExp, Handler]> = [
  // ── Auth ──────────────────────────────────────────────────────────────────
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

  // ── Profils (lecture publique) ────────────────────────────────────────────
  ['GET', /^\/api\/users$/, async (_req, _p, url) => {
    const limit = Math.min(Number(url.searchParams.get('limit') ?? 20) || 20, 100)
    const offset = Number(url.searchParams.get('offset') ?? 0) || 0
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

  // ── Profils (écriture : connecté + propriétaire ou admin) ─────────────────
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
    // Si on supprime son propre compte, on est déconnecté
    const cookies = auth.user.id === id ? clearSessionCookies() : auth.cookies
    return { status: 200, body: { deleted: id }, cookies }
  }],
]

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}`)
  const method = req.method ?? 'GET'

  try {
    if (method === 'GET' && url.pathname === '/') {
      const html = await readFile(join(__dirname, 'index.html'), 'utf-8')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(html)
    }

    for (const [m, pattern, handler] of routes) {
      const match = method === m && url.pathname.match(pattern)
      if (match) {
        const params = match.slice(1).map(decodeURIComponent)
        const { status, body, cookies } = await handler(req, params, url)
        return send(res, status, body, cookies)
      }
    }
    throw new HttpError(404, `Route inconnue : ${method} ${url.pathname}`)
  } catch (e) {
    const err = e as Error
    const status =
      e instanceof HttpError ? e.status
      : e instanceof InvalidUsernameError ? 400
      : e instanceof UsernameTakenError ? 409
      : 500
    if (status === 500) console.error(err)
    send(res, status, { error: status === 500 ? 'Erreur serveur' : err.message })
  }
})

server.listen(PORT, HOST, () => {
  console.log(`Serveur de test : http://localhost:${PORT}`)
})
