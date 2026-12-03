// Serveur de TEST pour la partie db (profiles) — à supprimer quand la vraie API sera prête.
// Lancer : npx tsx src/api/test/server.ts   puis ouvrir http://localhost:3001
//
// ⚠️ Utilise la clé service_role : écoute uniquement sur localhost, jamais en prod.

import { createServer, IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { supabase } from '../../backend/db/client'
import {
  createProfile,
  deleteProfile,
  getProfileById,
  getProfileByUsername,
  InvalidUsernameError,
  isUsernameTaken,
  listProfiles,
  normalizeUsername,
  updateProfile,
  UsernameTakenError,
} from '../../backend/db/users'

const PORT = Number(process.env.TEST_PORT ?? 3001)
const HOST = '127.0.0.1'

// ── Helpers ─────────────────────────────────────────────────────────────────

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body, null, 2))
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) raw += chunk
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'JSON invalide')
  }
}

function requireString(body: Record<string, unknown>, key: string): string {
  const value = body[key]
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `Champ "${key}" manquant`)
  return value
}

// ── Routes ──────────────────────────────────────────────────────────────────

type Handler = (req: IncomingMessage, params: string[], url: URL) => Promise<[number, unknown]>

const routes: Array<[string, RegExp, Handler]> = [
  // Liste des profils
  ['GET', /^\/api\/users$/, async (_req, _p, url) => {
    const limit = Number(url.searchParams.get('limit') ?? 20)
    const offset = Number(url.searchParams.get('offset') ?? 0)
    return [200, await listProfiles(limit, offset)]
  }],

  // Pseudo disponible ?
  ['GET', /^\/api\/username-taken\/([^/]+)$/, async (_req, [name]) => {
    return [200, { username: name, taken: await isUsernameTaken(name) }]
  }],

  // Profil par pseudo
  ['GET', /^\/api\/users\/by-username\/([^/]+)$/, async (_req, [name]) => {
    const profile = await getProfileByUsername(name)
    if (!profile) throw new HttpError(404, 'Profil introuvable')
    return [200, profile]
  }],

  // Profil par id
  ['GET', /^\/api\/users\/([0-9a-f-]{36})$/, async (_req, [id]) => {
    const profile = await getProfileById(id)
    if (!profile) throw new HttpError(404, 'Profil introuvable')
    return [200, profile]
  }],

  // Inscription : compte Supabase Auth + profil
  ['POST', /^\/api\/users$/, async (req) => {
    const body = await readJson(req)
    const email = requireString(body, 'email')
    const password = requireString(body, 'password')
    const username = normalizeUsername(requireString(body, 'username'))
    if (await isUsernameTaken(username)) throw new UsernameTakenError()

    const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true })
    if (error) throw new HttpError(400, error.message)

    try {
      return [201, await createProfile({ id: data.user.id, username })]
    } catch (e) {
      // Pas de compte sans profil : on annule la création du compte
      await supabase.auth.admin.deleteUser(data.user.id)
      throw e
    }
  }],

  // Modifier pseudo / avatar
  ['PATCH', /^\/api\/users\/([0-9a-f-]{36})$/, async (req, [id]) => {
    const body = await readJson(req)
    const changes: { username?: string; avatar_url?: string | null } = {}
    if (typeof body.username === 'string') changes.username = body.username
    if (typeof body.avatar_url === 'string' || body.avatar_url === null) changes.avatar_url = body.avatar_url
    const profile = await updateProfile(id, changes)
    if (!profile) throw new HttpError(404, 'Profil introuvable')
    return [200, profile]
  }],

  // Supprimer compte + profil
  ['DELETE', /^\/api\/users\/([0-9a-f-]{36})$/, async (_req, [id]) => {
    await deleteProfile(id)
    return [200, { deleted: id }]
  }],
]

// ── Serveur ─────────────────────────────────────────────────────────────────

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
        const [status, body] = await handler(req, params, url)
        return send(res, status, body)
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
    send(res, status, { error: err.message })
  }
})

server.listen(PORT, HOST, () => {
  console.log(`Serveur de test : http://localhost:${PORT}`)
})
