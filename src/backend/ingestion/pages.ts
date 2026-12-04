// pages.ts — génère les pages streamées par l'API (pages / blocks / media_assets)
// à partir des tables du musée (wagons / objets / sources).
//
// Une page par objet, slug `musee-<nom>`. Les blocs respectent la forme du `content`
// définie dans db/types.ts : section → { title, level? }, text → { text }, image → { caption? }.
// L'image d'un bloc `image` est dans media_assets (block_id).
//
// Mise à jour : chaque page garde un `content_hash`. Si rien n'a changé, elle n'est pas
// réécrite. Les pages `musee-*` dont l'objet a disparu sont supprimées.
// Les pages `demo-*` du seed ne sont jamais touchées.

import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { supabase } from '../db/client'
import type { BlockContent, BlockType } from '../db/types'
import { BUCKETS, downloadAsset } from '../storage/bucket'

const SLUG_PREFIX = 'musee-'

type PageBlock = { [T in BlockType]: { type: T; content: BlockContent[T]; asset?: PageAsset } }[BlockType]

type PageAsset = {
  public_url: string
  storage_path: string
  file_hash: string
  mime_type: string
  width: number | null
  height: number | null
  alt_text: string
  license: string
  source_url: string | null
}

type MuseePage = { slug: string; title: string; source_url: string; blocks: PageBlock[] }

type ObjetRow = {
  nom: string
  annee: number
  inventeurs: string[]
  description: string | null
  image_url: string | null
  image_credit: string | null
  image_source_url: string | null
  image_hash: string | null
  wagons: { debut: number; fin: number; titre: string } | null
  sources: { title: string; url: string }[]
}

export type PagesStats = { creees: number; misesAJour: number; inchangees: number; supprimees: number }

// ── Utilitaires ─────────────────────────────────────────────────────────────

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

function check<T>(res: { data: T; error: { message: string } | null }, action: string): T {
  if (res.error) throw new Error(`Erreur base de données (${action}) : ${res.error.message}`)
  return res.data
}

/** "Le télescope spatial James-Webb" → "musee-le-telescope-spatial-james-webb" */
export function slugify(nom: string): string {
  const base = nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // retire les accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return SLUG_PREFIX + base
}

/** Chemin dans le bucket à partir de l'URL publique (…/object/public/<bucket>/<chemin>). */
function storagePathFromUrl(url: string): string | null {
  const marker = `/object/public/${BUCKETS.assets}/`
  const i = url.indexOf(marker)
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length))
}

/** Dimensions et type de l'image stockée (lue depuis le bucket). */
async function readImageMeta(path: string) {
  const body = await downloadAsset(path)
  if (!body) return null
  const meta = await sharp(body).metadata()
  const mime = meta.format === 'svg' ? 'image/svg+xml' : `image/${meta.format}`
  return { width: meta.width ?? null, height: meta.height ?? null, mime }
}

// ── Construction des pages ──────────────────────────────────────────────────

async function buildPage(o: ObjetRow): Promise<MuseePage> {
  const source = o.sources[0]
  const blocks: PageBlock[] = [{ type: 'section', content: { title: o.nom, level: 1 } }]

  if (o.wagons) {
    const { debut, fin, titre } = o.wagons
    blocks.push({ type: 'text', content: { text: `${o.annee} · Wagon ${debut}-${fin} : ${titre}` } })
  }
  if (o.inventeurs.length > 0) {
    blocks.push({ type: 'text', content: { text: `Par : ${o.inventeurs.join(', ')}` } })
  }

  const path = o.image_url ? storagePathFromUrl(o.image_url) : null
  const meta = path ? await readImageMeta(path) : null
  if (o.image_url && path && meta) {
    blocks.push({
      type: 'image',
      content: { caption: o.image_credit ?? undefined },
      asset: {
        public_url: o.image_url,
        storage_path: path,
        file_hash: o.image_hash ?? sha256(o.image_url),
        mime_type: meta.mime,
        width: meta.width,
        height: meta.height,
        alt_text: o.nom,
        license: o.image_credit ?? 'Licence inconnue',
        source_url: o.image_source_url,
      },
    })
  }

  if (o.description) blocks.push({ type: 'text', content: { text: o.description } })
  if (source) {
    blocks.push({
      type: 'text',
      content: { text: `Source : ${source.title} (${source.url}). Texte sous licence CC BY-SA 4.0.` },
    })
  }

  return { slug: slugify(o.nom), title: o.nom, source_url: source?.url ?? '', blocks }
}

// ── Écriture ────────────────────────────────────────────────────────────────

/** Supprime les blocs d'une page et leurs assets (la page elle-même est gardée). */
async function clearBlocks(pageId: string): Promise<void> {
  const blocks = check(await supabase.from('blocks').select('id').eq('page_id', pageId), 'lecture blocs')
  const ids = (blocks ?? []).map((b) => b.id)
  if (ids.length) check(await supabase.from('media_assets').delete().in('block_id', ids), 'suppression assets')
  check(await supabase.from('blocks').delete().eq('page_id', pageId), 'suppression blocs')
}

async function insertBlocks(pageId: string, p: MuseePage): Promise<void> {
  const inserted = check(
    await supabase
      .from('blocks')
      .insert(p.blocks.map((b, position) => ({ page_id: pageId, type: b.type, position, content: b.content })))
      .select('id, position'),
    'insertion blocs',
  )
  const assets = p.blocks.flatMap((b, position) => {
    if (!b.asset) return []
    const block = (inserted ?? []).find((x) => x.position === position)
    return block ? [{ ...b.asset, block_id: block.id }] : []
  })
  if (assets.length) check(await supabase.from('media_assets').insert(assets), 'insertion assets')
}

/** Crée ou met à jour une page. Renvoie ce qui a été fait. */
async function upsertPage(p: MuseePage, force: boolean): Promise<'creee' | 'miseAJour' | 'inchangee'> {
  const hash = sha256(JSON.stringify(p))
  const existing = check(
    await supabase.from('pages').select('id, content_hash').eq('slug', p.slug).maybeSingle(),
    'lecture page',
  )

  if (existing && existing.content_hash === hash && !force) return 'inchangee'

  const fields = { title: p.title, source_url: p.source_url, content_hash: hash, updated_at: new Date().toISOString() }
  if (existing) {
    await clearBlocks(existing.id)
    check(await supabase.from('pages').update(fields).eq('id', existing.id), 'mise à jour page')
    await insertBlocks(existing.id, p)
    return 'miseAJour'
  }

  const created = check(
    await supabase.from('pages').insert({ ...fields, slug: p.slug }).select('id').single(),
    'création page',
  )
  if (!created) throw new Error(`Création de la page ${p.slug} : aucune ligne renvoyée`)
  await insertBlocks(created.id, p)
  return 'creee'
}

// ── Point d'entrée ──────────────────────────────────────────────────────────

/** Génère une page par objet réel. En dry-run, affiche seulement les pages. */
export async function syncPages({ dryRun = false, force = false } = {}): Promise<PagesStats> {
  const stats: PagesStats = { creees: 0, misesAJour: 0, inchangees: 0, supprimees: 0 }

  const objets = check(
    await supabase
      .from('objets')
      .select(
        'nom, annee, inventeurs, description, image_url, image_credit, image_source_url, image_hash, ' +
          'wagons(debut, fin, titre), sources(title, url)',
      )
      .eq('periode', 'reel')
      .order('annee'),
    'lecture objets',
  ) as unknown as ObjetRow[]

  const slugs = new Set<string>()
  for (const o of objets ?? []) {
    const page = await buildPage(o)
    slugs.add(page.slug)
    if (dryRun) {
      console.log(`  page ${page.slug} : ${page.blocks.map((b) => b.type).join(', ')}`)
      continue
    }
    const result = await upsertPage(page, force)
    if (result === 'creee') stats.creees++
    else if (result === 'miseAJour') stats.misesAJour++
    else stats.inchangees++
  }

  // Pages musee-* dont l'objet n'existe plus
  const all = check(
    await supabase.from('pages').select('id, slug').like('slug', `${SLUG_PREFIX}%`),
    'lecture pages',
  )
  for (const p of all ?? []) {
    if (slugs.has(p.slug)) continue
    console.log(`  - page supprimée : ${p.slug}`)
    if (dryRun) continue
    await clearBlocks(p.id)
    check(await supabase.from('pages').delete().eq('id', p.id), 'suppression page')
    stats.supprimees++
  }

  return stats
}
