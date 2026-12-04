// Accès à la table `pages`.

import { supabase } from './client'
import type { Page } from './types'

const PAGE_COLUMNS = 'id, slug, title, source_url, content_hash, updated_at'

/** Liste paginée des pages, triées par titre. */
export async function listPages(limit = 50, offset = 0): Promise<Page[]> {
  const { data, error } = await supabase
    .from('pages')
    .select(PAGE_COLUMNS)
    .order('title')
    .range(offset, offset + limit - 1)
  if (error) throw new Error(`Lecture des pages impossible : ${error.message}`)
  return (data ?? []) as Page[]
}

/** Page par slug, ou null si elle n'existe pas. */
export async function getPageBySlug(slug: string): Promise<Page | null> {
  const { data, error } = await supabase.from('pages').select(PAGE_COLUMNS).eq('slug', slug).maybeSingle()
  if (error) throw new Error(`Lecture de la page impossible : ${error.message}`)
  return data as Page | null
}

/** Page par id, ou null si elle n'existe pas. */
export async function getPageById(id: string): Promise<Page | null> {
  const { data, error } = await supabase.from('pages').select(PAGE_COLUMNS).eq('id', id).maybeSingle()
  if (error) throw new Error(`Lecture de la page impossible : ${error.message}`)
  return data as Page | null
}
