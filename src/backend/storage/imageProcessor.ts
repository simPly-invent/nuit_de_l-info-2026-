// imageProcessor.ts — validation, optimisation et miniatures des images avant upload
//
// Images classiques (png, jpg, webp) :
//   - image principale : rotation EXIF, largeur max 1600 px, convertie en webp
//   - miniature        : largeur max 320 px, webp
// SVG : gardé tel quel (vectoriel) s'il ne contient rien de dangereux,
//       la miniature est convertie en webp.
//
// Le format est détecté depuis le contenu du fichier (pas depuis l'extension
// ou le type annoncé), et tout le reste est rejeté.

import sharp from 'sharp'
import { hashFile, InvalidFileError, MAX_FILE_SIZE, uploadAsset, type BucketName } from './bucket'

// ── Config ──────────────────────────────────────────────────────────────────

export const MAIN_MAX_WIDTH = 1600
export const THUMB_MAX_WIDTH = 320
const WEBP_QUALITY = 80
const THUMB_QUALITY = 70
const MAX_INPUT_PIXELS = 50_000_000 // ~7000 x 7000, bloque les images piégées

/** Formats acceptés en entrée, tels que sharp les détecte. */
const ACCEPTED_FORMATS = ['png', 'jpeg', 'webp', 'svg'] as const
type InputFormat = (typeof ACCEPTED_FORMATS)[number]

// ── Types ───────────────────────────────────────────────────────────────────

export type ProcessedImage = {
  buffer: Buffer
  contentType: 'image/webp' | 'image/svg+xml'
  width: number
  height: number
}

export type ProcessResult = {
  originalFormat: InputFormat
  originalHash: string // sha256 du fichier d'origine (pour savoir s'il a déjà été importé)
  main: ProcessedImage
  thumb: ProcessedImage
}

/** Ce qu'il faut enregistrer dans la table des assets. */
export type StoredImage = {
  url: string
  path: string
  thumbUrl: string
  thumbPath: string
  width: number
  height: number
  size: number
  contentType: ProcessedImage['contentType']
  hash: string // sha256 de l'image principale stockée
  originalHash: string
  alreadyExisted: boolean
}

// ── Utilitaires ─────────────────────────────────────────────────────────────

function isAcceptedFormat(format: string | undefined): format is InputFormat {
  return ACCEPTED_FORMATS.includes(format as InputFormat)
}

/**
 * Refuse les SVG qui peuvent exécuter du code dans le navigateur.
 * Le bucket est public : un SVG piégé serait servi tel quel.
 */
function assertSafeSvg(body: Buffer): void {
  const text = body.toString('utf8')
  const dangerous = [
    /<script/i,
    /<foreignObject/i,
    /<iframe/i,
    /<embed/i,
    /<object/i,
    /\son[a-z]+\s*=/i, // onload=, onclick=…
    /javascript:/i,
    /<!ENTITY/i, // entités XML externes
  ]
  if (dangerous.some((re) => re.test(text))) {
    throw new InvalidFileError('SVG refusé : contient du script ou du contenu actif')
  }
}

/** Ouvre l'image avec sharp et lit son format réel et ses dimensions. */
async function inspect(input: Buffer) {
  if (input.length === 0) throw new InvalidFileError('Fichier vide')
  if (input.length > MAX_FILE_SIZE) {
    throw new InvalidFileError(`Fichier trop gros : ${input.length} octets (max ${MAX_FILE_SIZE})`)
  }
  let meta: sharp.Metadata
  try {
    meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata()
  } catch {
    throw new InvalidFileError('Fichier illisible ou pas une image')
  }
  if (!isAcceptedFormat(meta.format)) {
    throw new InvalidFileError(`Format refusé : ${meta.format ?? 'inconnu'}`)
  }
  if (!meta.width || !meta.height) throw new InvalidFileError('Dimensions introuvables')
  return { format: meta.format, width: meta.width, height: meta.height }
}

/** Redimensionne (sans agrandir) et convertit en webp. */
async function toWebp(input: Buffer, maxWidth: number, quality: number): Promise<ProcessedImage> {
  const { data, info } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate() // applique l'orientation EXIF
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer({ resolveWithObject: true }) // les métadonnées (EXIF, GPS) ne sont pas copiées
  return { buffer: data, contentType: 'image/webp', width: info.width, height: info.height }
}

// ── Traitement ──────────────────────────────────────────────────────────────

/** Valide l'image et prépare la version principale et la miniature (sans upload). */
export async function processImage(input: Buffer): Promise<ProcessResult> {
  const { format, width, height } = await inspect(input)
  const originalHash = hashFile(input)

  if (format === 'svg') {
    assertSafeSvg(input)
    return {
      originalFormat: format,
      originalHash,
      main: { buffer: input, contentType: 'image/svg+xml', width, height },
      thumb: await toWebp(input, THUMB_MAX_WIDTH, THUMB_QUALITY),
    }
  }

  const [main, thumb] = await Promise.all([
    toWebp(input, MAIN_MAX_WIDTH, WEBP_QUALITY),
    toWebp(input, THUMB_MAX_WIDTH, THUMB_QUALITY),
  ])
  return { originalFormat: format, originalHash, main, thumb }
}

/**
 * Traite l'image puis l'envoie dans le bucket :
 * principale dans `images/`, miniature dans `thumbs/`.
 */
export async function processAndUpload(input: Buffer, bucket?: BucketName): Promise<StoredImage> {
  const { main, thumb, originalHash } = await processImage(input)
  const [mainUp, thumbUp] = await Promise.all([
    uploadAsset(main.buffer, main.contentType, { bucket, folder: 'images' }),
    uploadAsset(thumb.buffer, thumb.contentType, { bucket, folder: 'thumbs' }),
  ])
  return {
    url: mainUp.url,
    path: mainUp.path,
    thumbUrl: thumbUp.url,
    thumbPath: thumbUp.path,
    width: main.width,
    height: main.height,
    size: mainUp.size,
    contentType: main.contentType,
    hash: mainUp.hash,
    originalHash,
    alreadyExisted: mainUp.alreadyExisted,
  }
}
