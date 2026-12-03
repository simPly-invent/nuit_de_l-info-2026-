// parser.ts — récupère le contenu d'un article Wikipédia et son image
//
// API utilisées (gratuites, sans clé) :
//   - fr.wikipedia.org/w/api.php : résumé, URL, nom de l'image principale
//   - commons.wikimedia.org/w/api.php : licence, auteur et URL de l'image
//
// Une image n'est gardée que si sa licence est libre (domaine public, CC0, CC BY, CC BY-SA).
// Les licences CC BY demandent de citer l'auteur : voir `credit`.

import { WIKIPEDIA_LANG } from './sources'

// Wikimedia demande un User-Agent qui identifie le script
const HEADERS = { 'User-Agent': 'musee-train-ingestion/1.0 (Nuit de l\'Info 2026)' }
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const IMAGE_WIDTH = 1600 // Commons génère une version à cette largeur (png pour les svg)

// ── Types ───────────────────────────────────────────────────────────────────

export type Article = {
  title: string
  url: string
  description: string
  imageFile: string | null // nom du fichier sur Commons, ex. "Kepler.jpg"
}

export type ImageInfo = {
  downloadUrl: string
  pageUrl: string // page de l'image sur Commons (pour la citer)
  licence: string // ex. "CC BY-SA 4.0"
  author: string
  credit: string // texte à afficher sous l'image
}

// ── Utilitaires ─────────────────────────────────────────────────────────────

const DELAY_MS = 1000 // pause entre deux requêtes, pour ne pas surcharger Wikimedia
const MAX_RETRIES = 4
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let lastRequest = 0

/**
 * fetch avec une pause minimale entre les requêtes.
 * Si Wikimedia répond 429 (trop de requêtes) ou 503, on attend puis on réessaie.
 */
async function politeFetch(url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const wait = lastRequest + DELAY_MS - Date.now()
    if (wait > 0) await sleep(wait)
    lastRequest = Date.now()

    const res = await fetch(url, { headers: HEADERS })
    if ((res.status !== 429 && res.status !== 503) || attempt >= MAX_RETRIES) return res
    const retryAfter = Number(res.headers.get('retry-after')) || 2 ** (attempt + 1)
    await sleep(Math.min(retryAfter, 60) * 1000)
  }
}

async function getJson(url: string): Promise<any> {
  const res = await politeFetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${url}`)
  return res.json()
}

function apiUrl(host: string, params: Record<string, string>): string {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  return `https://${host}/w/api.php?${query}`
}

/** Retire les balises HTML et les espaces en trop (le champ Artist de Commons est en HTML). */
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
}

/** Licences libres acceptées, telles que Commons les code (ex. "cc-by-sa-4.0", "pd"). */
function isFreeLicence(code: string): boolean {
  return /^(pd|cc0|cc-by(-sa)?-\d(\.\d)?)/i.test(code)
}

// ── Article ─────────────────────────────────────────────────────────────────

/** Récupère le résumé d'un article (3 premières phrases) et son image principale. */
export async function fetchArticle(title: string): Promise<Article> {
  const data = await getJson(
    apiUrl(`${WIKIPEDIA_LANG}.wikipedia.org`, {
      action: 'query',
      prop: 'extracts|pageimages|info',
      titles: title,
      redirects: '1',
      exintro: '1',
      explaintext: '1',
      exsentences: '3',
      piprop: 'name',
      inprop: 'url',
    }),
  )
  const page = data.query?.pages?.[0]
  if (!page || page.missing) throw new Error(`Article Wikipédia introuvable : ${title}`)

  return {
    title: page.title,
    url: page.canonicalurl ?? page.fullurl,
    description: String(page.extract ?? '').replace(/\s*\n+\s*/g, ' ').trim(),
    imageFile: page.pageimage ?? null,
  }
}

// ── Image ───────────────────────────────────────────────────────────────────

/**
 * Infos et licence d'une image Commons.
 * Renvoie null si l'image n'est pas sur Commons ou si sa licence n'est pas libre.
 */
export async function fetchImageInfo(file: string): Promise<ImageInfo | null> {
  const data = await getJson(
    apiUrl('commons.wikimedia.org', {
      action: 'query',
      prop: 'imageinfo',
      titles: `File:${file}`,
      iiprop: 'url|extmetadata',
      iiurlwidth: String(IMAGE_WIDTH),
      iiextmetadatafilter: 'License|LicenseShortName|Artist',
    }),
  )
  const info = data.query?.pages?.[0]?.imageinfo?.[0]
  if (!info) return null // image absente de Commons (ex. image locale non libre)

  const meta = info.extmetadata ?? {}
  const code = String(meta.License?.value ?? '')
  if (!isFreeLicence(code)) return null

  const licence = String(meta.LicenseShortName?.value ?? code)
  const author = stripHtml(String(meta.Artist?.value ?? '')) || 'Auteur inconnu'
  return {
    downloadUrl: info.thumburl ?? info.url,
    pageUrl: info.descriptionurl,
    licence,
    author,
    credit: `${author}, ${licence}, via Wikimedia Commons`,
  }
}

/** Télécharge une image (10 Mo max). */
export async function downloadImage(url: string): Promise<Buffer> {
  const res = await politeFetch(url)
  if (!res.ok) throw new Error(`Téléchargement impossible (HTTP ${res.status}) : ${url}`)
  const length = Number(res.headers.get('content-length') ?? 0)
  if (length > MAX_IMAGE_BYTES) throw new Error(`Image trop grosse : ${length} octets`)
  const body = Buffer.from(await res.arrayBuffer())
  if (body.length > MAX_IMAGE_BYTES) throw new Error(`Image trop grosse : ${body.length} octets`)
  return body
}
