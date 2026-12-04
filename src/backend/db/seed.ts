// Jeu de données de démo pour développer le front sans attendre l'ingestion.
//
//   npm run db:seed            → (ré)insère les pages de démo (idempotent)
//   npm run db:seed -- --clean → supprime les pages de démo
//
// Ne touche qu'aux pages dont le slug commence par `demo-`.

import { createHash } from 'node:crypto'
import { supabase } from './client'
import type { BlockContent, BlockType } from './types'

type SeedBlock = { [T in BlockType]: { type: T; content: BlockContent[T]; asset?: SeedAsset } }[BlockType]
type SeedAsset = { svg: string; alt: string; width: number; height: number }
type SeedPage = { slug: string; title: string; source_url: string; blocks: SeedBlock[] }

/** Image SVG générée (data URI) : pas de fichier ni de licence externe à gérer. */
function svgBanner(text: string, color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300" viewBox="0 0 800 300">`
    + `<rect width="800" height="300" fill="${color}"/>`
    + `<text x="400" y="165" font-family="sans-serif" font-size="42" fill="#fff" text-anchor="middle">${text}</text>`
    + `</svg>`
}

const PAGES: SeedPage[] = [
  {
    slug: 'demo-bienvenue',
    title: 'Bienvenue',
    source_url: 'https://example.com/demo/bienvenue',
    blocks: [
      { type: 'section', content: { title: 'Bienvenue', level: 1 } },
      { type: 'text', content: { text: 'Cette page de démo est streamée bloc par bloc depuis la base Supabase.' } },
      {
        type: 'image',
        content: { caption: 'Une image de démonstration' },
        asset: { svg: svgBanner('Nuit de l’Info 2026', '#3b5bdb'), alt: 'Bannière Nuit de l’Info 2026', width: 800, height: 300 },
      },
      { type: 'section', content: { title: 'Comment ça marche ?', level: 2 } },
      { type: 'text', content: { text: 'Le front ouvre un EventSource sur /pages/:slug/stream et affiche chaque message reçu.' } },
      { type: 'text', content: { text: 'À la réception du message « end », il ferme le flux.' } },
    ],
  },
  {
    slug: 'demo-guide',
    title: 'Guide de démo',
    source_url: 'https://example.com/demo/guide',
    blocks: [
      { type: 'section', content: { title: 'Guide', level: 1 } },
      { type: 'text', content: { text: 'Deuxième page de démo, pour tester la navigation entre pages.' } },
      { type: 'section', content: { title: 'Les types de blocs', level: 2 } },
      { type: 'text', content: { text: 'section → { title, level }, text → { text }, image → { caption } + asset.' } },
      {
        type: 'image',
        content: { caption: 'Une deuxième image' },
        asset: { svg: svgBanner('Guide', '#2b8a3e'), alt: 'Bannière verte « Guide »', width: 800, height: 300 },
      },
    ],
  },
]

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

async function check<T>(promise: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await promise
  if (error) throw new Error(`${what} : ${error.message}`)
  return data
}

/** Comme check, mais exige un résultat non vide. */
async function checkRow<T>(promise: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const data = await check(promise, what)
  if (data === null || data === undefined) throw new Error(`${what} : aucun résultat`)
  return data
}

/** Supprime une page et tout ce qui en dépend (assets → blocs → page). */
async function removePage(slug: string): Promise<boolean> {
  const page = await check(supabase.from('pages').select('id').eq('slug', slug).maybeSingle(), `lecture ${slug}`)
  if (!page) return false
  const blocks = await check(supabase.from('blocks').select('id').eq('page_id', page.id), `blocs ${slug}`)
  const blockIds = (blocks ?? []).map((b) => b.id)
  if (blockIds.length) await check(supabase.from('media_assets').delete().in('block_id', blockIds), `assets ${slug}`)
  await check(supabase.from('blocks').delete().eq('page_id', page.id), `suppression blocs ${slug}`)
  await check(supabase.from('pages').delete().eq('id', page.id), `suppression page ${slug}`)
  return true
}

async function insertPage(p: SeedPage) {
  const page = await checkRow(
    supabase
      .from('pages')
      .insert({ slug: p.slug, title: p.title, source_url: p.source_url, content_hash: sha256(JSON.stringify(p.blocks)) })
      .select('id')
      .single(),
    `insertion page ${p.slug}`,
  )

  const blocks = await checkRow(
    supabase
      .from('blocks')
      .insert(p.blocks.map((b, position) => ({ page_id: page.id, type: b.type, position, content: b.content })))
      .select('id, position'),
    `insertion blocs ${p.slug}`,
  )

  const assets = p.blocks.flatMap((b, position) => {
    if (!b.asset) return []
    const blockId = blocks.find((x) => x.position === position)!.id
    return [{
      block_id: blockId,
      public_url: `data:image/svg+xml;utf8,${encodeURIComponent(b.asset.svg)}`,
      storage_path: `demo/${p.slug}-${position}.svg`,
      file_hash: sha256(b.asset.svg),
      mime_type: 'image/svg+xml',
      width: b.asset.width,
      height: b.asset.height,
      alt_text: b.asset.alt,
      license: 'CC0 (image générée)',
      source_url: p.source_url,
    }]
  })
  if (assets.length) await check(supabase.from('media_assets').insert(assets), `insertion assets ${p.slug}`)
  console.log(`✔ ${p.slug} : ${blocks.length} blocs, ${assets.length} image(s)`)
}

async function main() {
  const clean = process.argv.includes('--clean')
  for (const p of PAGES) {
    const removed = await removePage(p.slug)
    if (clean) console.log(removed ? `✘ ${p.slug} supprimée` : `- ${p.slug} absente`)
    else await insertPage(p)
  }
}

main().catch((e) => {
  console.error('Seed échoué :', e.message)
  process.exit(1)
})
