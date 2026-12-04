// Types partagés de la base (tables pages, blocks, media_assets).
// Le type Profile est dans users.ts.

/** Types de blocs connus. L'ingestion peut en ajouter : le stream renvoie `type` tel quel. */
export type BlockType = 'section' | 'text' | 'image'

/** Forme du `content` (jsonb) selon le type de bloc — contrat entre ingestion, API et front. */
export type BlockContent = {
  section: { title: string; level?: 1 | 2 | 3 }
  text: { text: string }
  image: { caption?: string }
}

export type Page = {
  id: string
  slug: string
  title: string
  source_url: string
  content_hash: string | null
  updated_at: string
}

export type Block = {
  id: string
  page_id: string
  type: BlockType | string
  position: number
  content: unknown
}

/** Asset tel que renvoyé au front (sans les champs internes storage_path / file_hash). */
export type Asset = {
  url: string
  alt: string | null
  width: number | null
  height: number | null
  mime_type: string | null
  license: string | null
  source_url: string | null
}

/** Bloc prêt à être streamé : avec son image s'il en a une. */
export type BlockWithAsset = Omit<Block, 'page_id'> & { asset: Asset | null }
