# DB

Base de données Supabase : utilisateurs, pages et blocs de contenu.
Tout s'importe depuis `src/backend/db` (`index.ts`).

```bash
npm run db:seed            # insère les pages de démo (demo-bienvenue, demo-guide), relançable
npm run db:seed -- --clean # supprime les pages de démo
npm run db:test            # vérifie connexion, tables et fonctions (lecture seule)
```

| Fichier | Contenu |
|---|---|
| `client.ts` | client Supabase partagé (clé service_role, backend uniquement) |
| `types.ts` | `Page`, `Block`, `BlockContent`, `Asset`, `BlockWithAsset` |
| `users.ts` | profils : `getProfileById`, `createProfile`, `updateProfile`, `isUsernameTaken`… |
| `pages.ts` | `listPages`, `getPageBySlug`, `getPageById` |
| `blocks.ts` | `getPageBlocks` (triés par position, avec l'image), `getAssetsByBlockIds` |
| `seed.ts` | données de démo |
| `test.ts` | test rapide |
| `rls.sql` | RLS de `pages`, `blocks`, `media_assets` (à exécuter dans l'éditeur SQL) |

## Tables

- `profiles` : `id` (= `auth.users.id`), `username`, `avatar_url`, `role`, `created_at`, `updated_at`
- `pages` : `id`, `slug`, `title`, `source_url`, `content_hash`, `updated_at`
- `blocks` : `id`, `page_id`, `type`, `position`, `content` (jsonb)
- `media_assets` : `id`, `block_id`, `public_url`, `storage_path`, `file_hash`, `mime_type`, `width`, `height`, `alt_text`, `license`, `source_url`, `created_at`

## Forme du `content` selon le type de bloc

| `type` | `content` |
|---|---|
| `section` | `{ title, level? }` (level 1 à 3) |
| `text` | `{ text }` |
| `image` | `{ caption? }` — l'image elle-même est dans `media_assets` (`block_id`) |

L'ingestion doit respecter cette forme : le stream la renvoie telle quelle au front.
