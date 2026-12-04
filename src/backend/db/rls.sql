-- RLS des tables de contenu : aucun accès direct, tout passe par l'API.
-- À exécuter une fois dans l'éditeur SQL Supabase (relançable sans risque).
--
-- Le front n'appelle jamais Supabase directement (il passe par l'API), et le backend
-- (API, ingestion, seed) utilise la clé service_role, qui ignore le RLS.
-- RLS activé sans aucune policy = la clé anon et les utilisateurs connectés ne peuvent
-- ni lire ni écrire ces tables, même si quelqu'un leur donne un GRANT par erreur.
--
-- État constaté le 2026-12-04 : la clé anon n'a déjà aucun droit sur `pages`
-- (permission denied) ; ce script ajoute une seconde barrière.

alter table public.pages        enable row level security;
alter table public.blocks       enable row level security;
alter table public.media_assets enable row level security;

-- Supprime d'éventuelles policies de lecture publique créées auparavant
drop policy if exists "pages lisibles par tous"  on public.pages;
drop policy if exists "blocs lisibles par tous"  on public.blocks;
drop policy if exists "assets lisibles par tous" on public.media_assets;
