// Accès aux tables `blocks` et `media_assets` (image rattachée à un bloc via block_id).

import { supabase } from './client'
import type { Asset, BlockWithAsset } from './types'

/** Blocs d'une page triés par position, avec l'image attachée quand il y en a une. */
export async function getPageBlocks(pageId: string): Promise<BlockWithAsset[]> {
  const { data: blocks, error } = await supabase
    .from('blocks')
    .select('id, type, position, content')
    .eq('page_id', pageId)
    .order('position')
  if (error) throw new Error(`Lecture des blocs impossible : ${error.message}`)
  if (!blocks?.length) return []

  const assets = await getAssetsByBlockIds(blocks.map((b) => b.id))
  return blocks.map((b) => ({ ...b, asset: assets.get(b.id) ?? null }))
}

/** Assets des blocs donnés, indexés par block_id. */
export async function getAssetsByBlockIds(blockIds: string[]): Promise<Map<string, Asset>> {
  const byBlock = new Map<string, Asset>()
  if (!blockIds.length) return byBlock

  const { data, error } = await supabase
    .from('media_assets')
    .select('block_id, public_url, alt_text, width, height, mime_type, license, source_url')
    .in('block_id', blockIds)
  if (error) throw new Error(`Lecture des assets impossible : ${error.message}`)

  for (const a of data ?? []) {
    byBlock.set(a.block_id, {
      url: a.public_url,
      alt: a.alt_text,
      width: a.width,
      height: a.height,
      mime_type: a.mime_type,
      license: a.license,
      source_url: a.source_url,
    })
  }
  return byBlock
}
