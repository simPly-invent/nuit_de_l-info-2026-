// bucket.ts — accès à Supabase Storage (assets Wagon, images)
// Les buckets sont créés dans le dashboard Supabase (Storage) :
//   - nuitdelinfo : public, 10 Mo max, png / jpg / webp / svg
//   - modeles     : public, sans restriction
//
// Les fichiers sont rangés par leur hash (sha256) : `images/<hash>.<ext>`.
// Même contenu = même chemin, donc pas de doublon dans le bucket.
//
// ⚠️ Utilise la clé service_role (ignore le RLS) : ne jamais importer côté frontend.

import { createHash } from 'node:crypto'
import { supabase } from '../db/client'

// ── Config ──────────────────────────────────────────────────────────────────

export const BUCKETS = {
  assets: 'nuitdelinfo',
  modeles: 'modeles',
} as const

export type BucketName = (typeof BUCKETS)[keyof typeof BUCKETS]

const DEFAULT_BUCKET: BucketName = BUCKETS.assets

/** Formats acceptés et extension associée. */
export const ALLOWED_MIME_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
} as const

export type AllowedMimeType = keyof typeof ALLOWED_MIME_TYPES

export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 Mo, comme le bucket

// ── Types ───────────────────────────────────────────────────────────────────

export type UploadedAsset = {
  bucket: BucketName
  path: string // chemin dans le bucket, ex. images/ab12….webp
  url: string // URL publique, utilisable directement par le front
  hash: string // sha256 du fichier (pour la table assets)
  size: number // en octets
  contentType: AllowedMimeType
  alreadyExisted: boolean // true si le fichier était déjà dans le bucket
}

export type UploadOptions = {
  bucket?: BucketName
  folder?: string // dossier dans le bucket, 'images' par défaut
}

// ── Erreurs ─────────────────────────────────────────────────────────────────

export class InvalidFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidFileError'
  }
}

/** Traduit une erreur Supabase Storage. */
function toError(action: string, error: { message: string }): Error {
  return new Error(`Erreur storage (${action}) : ${error.message}`)
}

// ── Utilitaires ─────────────────────────────────────────────────────────────

/** sha256 hexadécimal d'un fichier. */
export function hashFile(body: Buffer): string {
  return createHash('sha256').update(body).digest('hex')
}

export function isAllowedMimeType(type: string): type is AllowedMimeType {
  return type in ALLOWED_MIME_TYPES
}

/** Vérifie le type et la taille, lève InvalidFileError sinon. */
export function validateFile(body: Buffer, contentType: string): AllowedMimeType {
  if (!isAllowedMimeType(contentType)) {
    throw new InvalidFileError(`Format refusé : ${contentType}`)
  }
  if (body.length === 0) throw new InvalidFileError('Fichier vide')
  if (body.length > MAX_FILE_SIZE) {
    throw new InvalidFileError(`Fichier trop gros : ${body.length} octets (max ${MAX_FILE_SIZE})`)
  }
  return contentType
}

/** Nettoie un nom de dossier : pas de `..`, pas de `/` au début ou à la fin. */
function cleanFolder(folder: string): string {
  const clean = folder.trim().replace(/^\/+|\/+$/g, '')
  if (!/^[a-zA-Z0-9_\-/]+$/.test(clean) || clean.split('/').includes('..')) {
    throw new InvalidFileError(`Dossier invalide : ${folder}`)
  }
  return clean
}

// ── Lecture ─────────────────────────────────────────────────────────────────

/** URL publique d'un fichier (le bucket doit être public). Ne vérifie pas qu'il existe. */
export function getPublicUrl(path: string, bucket: BucketName = DEFAULT_BUCKET): string {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/** URL temporaire (utile si un bucket devient privé). Durée en secondes. */
export async function getSignedUrl(
  path: string,
  expiresIn = 3600,
  bucket: BucketName = DEFAULT_BUCKET,
): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn)
  if (error) throw toError('signed url', error)
  return data.signedUrl
}

/** true si le fichier existe dans le bucket. */
export async function assetExists(path: string, bucket: BucketName = DEFAULT_BUCKET): Promise<boolean> {
  const { data, error } = await supabase.storage.from(bucket).exists(path)
  if (error) {
    // Supabase renvoie une erreur 400/404 quand le fichier n'existe pas
    const status = (error as { statusCode?: string | number }).statusCode
    if (status !== undefined && ['400', '404'].includes(String(status))) return false
    throw toError('exists', error)
  }
  return data
}

/** Télécharge un fichier, ou null s'il n'existe pas. */
export async function downloadAsset(path: string, bucket: BucketName = DEFAULT_BUCKET): Promise<Buffer | null> {
  const { data, error } = await supabase.storage.from(bucket).download(path)
  if (error) {
    if (!(await assetExists(path, bucket))) return null
    throw toError('download', error)
  }
  return Buffer.from(await data.arrayBuffer())
}

/** Liste les fichiers d'un dossier (100 max par appel). */
export async function listAssets(
  folder = 'images',
  limit = 100,
  offset = 0,
  bucket: BucketName = DEFAULT_BUCKET,
): Promise<{ name: string; path: string; url: string; size: number | null }[]> {
  const dir = cleanFolder(folder)
  const { data, error } = await supabase.storage
    .from(bucket)
    .list(dir, { limit, offset, sortBy: { column: 'name', order: 'asc' } })
  if (error) throw toError('list', error)
  return (data ?? [])
    .filter((f) => f.id !== null) // les sous-dossiers ont un id null
    .map((f) => {
      const path = `${dir}/${f.name}`
      return { name: f.name, path, url: getPublicUrl(path, bucket), size: f.metadata?.size ?? null }
    })
}

// ── Écriture ────────────────────────────────────────────────────────────────

/**
 * Upload un fichier dans le bucket, rangé par hash.
 * Si le même fichier existe déjà, il n'est pas renvoyé (alreadyExisted = true).
 */
export async function uploadAsset(
  body: Buffer,
  contentType: string,
  { bucket = DEFAULT_BUCKET, folder = 'images' }: UploadOptions = {},
): Promise<UploadedAsset> {
  const type = validateFile(body, contentType)
  const hash = hashFile(body)
  const path = `${cleanFolder(folder)}/${hash}.${ALLOWED_MIME_TYPES[type]}`
  const result = {
    bucket,
    path,
    url: getPublicUrl(path, bucket),
    hash,
    size: body.length,
    contentType: type,
  }

  const { error } = await supabase.storage.from(bucket).upload(path, body, {
    contentType: type,
    cacheControl: '31536000', // 1 an : le contenu ne change jamais pour un même hash
    upsert: false,
  })

  if (error) {
    // Déjà présent : même hash = même contenu, ce n'est pas une erreur
    if (await assetExists(path, bucket)) return { ...result, alreadyExisted: true }
    throw toError('upload', error)
  }
  return { ...result, alreadyExisted: false }
}

/** Supprime un ou plusieurs fichiers. */
export async function deleteAssets(paths: string[], bucket: BucketName = DEFAULT_BUCKET): Promise<void> {
  if (paths.length === 0) return
  const { error } = await supabase.storage.from(bucket).remove(paths)
  if (error) throw toError('delete', error)
}
