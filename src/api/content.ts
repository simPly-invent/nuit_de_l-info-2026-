// Lecture des pages et de leurs blocs pour l'API.
//
// ⚠️ TEMPORAIRE : ces requêtes ont leur place dans src/backend/db/pages.ts et blocks.ts
// (côté collègue). Quand elles y seront, remplacer le contenu de ce fichier par des
// réexports, par exemple :  export { getPageBySlug, listPages } from '../backend/db'
// Le reste de l'API n'importe que ce fichier : rien d'autre à changer.
//
// Tables lues : pages, blocks, media_assets (image rattachée à un bloc via block_id).

import { supabase } from '../backend/db/client'

export type PageMeta = {
  id: string
  slug: string
  title: string
  source_url: string | null
  updated_at: string
}

export type Asset = {
  url: string
  alt: string | null
  width: number | null
  height: number | null
  mime_type: string | null
  license: string | null
  source_url: string | null
}

export type PageBlock = {
  id: string
  type: string // 'text' | 'image' | 'section' …
  position: number
  content: unknown // jsonb : forme libre selon le type
  asset: Asset | null // renseigné pour les blocs image
}

const PAGE_COLUMNS = 'id, slug, title, source_url, updated_at'

export async function listPages(limit = 50, offset = 0): Promise<PageMeta[]> {
  const { data, error } = await supabase
    .from('pages')
    .select(PAGE_COLUMNS)
    .order('title')
    .range(offset, offset + limit - 1)
  if (error) throw new Error(`Lecture des pages impossible : ${error.message}`)
  return (data ?? []) as PageMeta[]
}

export async function getPageBySlug(slug: string): Promise<PageMeta | null> {
  const { data, error } = await supabase.from('pages').select(PAGE_COLUMNS).eq('slug', slug).maybeSingle()
  if (error) throw new Error(`Lecture de la page impossible : ${error.message}`)
  return data as PageMeta | null
}

/** Blocs d'une page triés par position, avec l'asset image attaché quand il existe. */
export async function getPageBlocks(pageId: string): Promise<PageBlock[]> {
  const { data: blocks, error } = await supabase
    .from('blocks')
    .select('id, type, position, content')
    .eq('page_id', pageId)
    .order('position')
  if (error) throw new Error(`Lecture des blocs impossible : ${error.message}`)
  if (!blocks?.length) return []

  const { data: assets, error: assetError } = await supabase
    .from('media_assets')
    .select('block_id, public_url, alt_text, width, height, mime_type, license, source_url')
    .in('block_id', blocks.map((b) => b.id))
  if (assetError) throw new Error(`Lecture des assets impossible : ${assetError.message}`)

  const assetByBlock = new Map<string, Asset>()
  for (const a of assets ?? []) {
    assetByBlock.set(a.block_id, {
      url: a.public_url,
      alt: a.alt_text,
      width: a.width,
      height: a.height,
      mime_type: a.mime_type,
      license: a.license,
      source_url: a.source_url,
    })
  }

  return blocks.map((b) => ({ ...b, asset: assetByBlock.get(b.id) ?? null })) as PageBlock[]
}
