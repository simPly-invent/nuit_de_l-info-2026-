// Petits utilitaires HTTP partagés par l'API (sans dépendance externe)

import type { IncomingMessage, ServerResponse } from 'node:http'

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function send(res: ServerResponse, status: number, body: unknown, cookies: string[] = []) {
  const headers: Record<string, string | string[]> = { 'Content-Type': 'application/json; charset=utf-8' }
  if (cookies.length) headers['Set-Cookie'] = cookies
  res.writeHead(status, headers)
  res.end(JSON.stringify(body, null, 2))
}

const MAX_BODY = 100_000 // 100 Ko : largement assez pour du JSON de formulaire

export async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > MAX_BODY) throw new HttpError(413, 'Requête trop volumineuse')
  }
  if (!raw) return {}
  try {
    const data = JSON.parse(raw)
    if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error()
    return data
  } catch {
    throw new HttpError(400, 'JSON invalide')
  }
}

export function requireString(body: Record<string, unknown>, key: string): string {
  const value = body[key]
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `Champ "${key}" manquant`)
  return value
}

// ── Cookies ─────────────────────────────────────────────────────────────────

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {}
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const name = part.slice(0, i).trim()
    try {
      cookies[name] = decodeURIComponent(part.slice(i + 1).trim())
    } catch {
      // cookie mal encodé : ignoré
    }
  }
  return cookies
}

const SECURE = process.env.NODE_ENV === 'production'

/** Cookie httpOnly (inaccessible au JS du front), envoyé aussi par EventSource. */
export function serializeCookie(name: string, value: string, maxAgeSeconds: number): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    ...(SECURE ? ['Secure'] : []),
  ].join('; ')
}
