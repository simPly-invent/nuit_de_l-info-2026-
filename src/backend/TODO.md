# TODO — Backend

Flux cible : `backend → api (stream SSE) → frontend (affichage)`

> Le RAG n'est pas utilisé pour l'instant.

## Commun (à décider ensemble en premier)

- [x] Choisir la stack backend → **TypeScript + Node (`tsx`)**, `node:http` sans framework, `@supabase/supabase-js`
- [x] Initialiser le projet (`package.json`, `tsconfig.json`, `.gitignore`, scripts `npm run api` / `api:test` / `typecheck`)
- [ ] Ajouter un linter (ESLint / Prettier) — optionnel
- [x] Fixer le format des messages streamés : `{ "type": "page" | "text" | "image" | "section" | "end" | "error", "data": ... }` (détail dans `src/api/README.md`)
- [x] Définir le schéma de données d'une « page » → tables `pages`, `blocks` (ordre = `position`, contenu = `content` jsonb), `media_assets` (liée par `block_id`)

### Hébergement : **Supabase** ✅ (choisi)

Supabase fournit tout (offre gratuite, quotas à surveiller) :
- **DB** : PostgreSQL → pages, blocs, users, assets
- **Storage** : Supabase Storage → fichiers (assets Wagon, images)
- **Auth** : Supabase Auth → login

- [x] Créer le projet Supabase
- [ ] Inviter l'autre membre sur le projet Supabase
- [x] Mettre `SUPABASE_URL` et les clés dans un `.env` (jamais commité) + un `.env.example`
- [x] ⚠️ La clé `service_role` reste côté backend uniquement, jamais dans le front
- [x] Activer le RLS sur `profiles` (lecture publique, modification de son propre profil)
- [x] Vérifier le RLS sur `pages`, `blocks`, `media_assets` → la clé anon n'a déjà aucun accès (vérifié)
- [ ] Exécuter `src/backend/db/rls.sql` dans l'éditeur SQL Supabase (seconde barrière : RLS sans policy)

---

## mobenais — DB, streaming et login

> Répartition actuelle : **l'API (`src/api/`) est faite par mobenais**, les fichiers TS de `src/backend/db/` par le collègue.

### `db/`
- [x] Mettre en place la base de données (Supabase) + client partagé `db/client.ts`
- [x] Créer le schéma : `profiles` (liée à `auth.users`), `pages`, `blocks`, `media_assets`
- [x] Fonctions d'accès utilisateurs : `db/users.ts` (get / create / update / delete profil, pseudo pris…)
- [x] Fonctions d'accès pages et blocs : `db/pages.ts` (`listPages`, `getPageBySlug`, `getPageById`), `db/blocks.ts` (`getPageBlocks` avec l'image)
- [x] `db/types.ts` : `Page`, `Block`, `BlockContent`, `Asset`, `BlockWithAsset`
- [x] `db/index.ts` : réexporte tout — l'API importe depuis `src/backend/db`
- [x] Jeu de données de test : `npm run db:seed` (2 pages de démo, 11 blocs, 2 images) / `-- --clean` pour les retirer
- [x] `db/test.ts` réécrit : `npm run db:test` (connexion, tables, fonctions)

### Streaming (lien avec `src/api`)
- [x] Endpoint SSE : `GET /pages/:slug/stream` (par slug plutôt que par id)
- [x] Envoyer les infos de la page, puis les blocs un par un (avec leur image), puis un message `end`
- [x] Gérer les erreurs (`error` 404 / 500 dans le flux) et la déconnexion du client
- [x] Tester avec `curl -N` et la page de test (`npm run api:test` → http://localhost:3001)
- [x] Routes annexes : `GET /pages`, `GET /pages/:slug`, `GET /health`, CORS (`FRONTEND_ORIGIN`)

### Login / authentification
- [x] Utiliser Supabase Auth (email + mot de passe ; hash géré par Supabase)
- [x] Session dans des cookies httpOnly (access + refresh token, renouvellement automatique)
- [x] Endpoint `POST /auth/register` : compte Supabase Auth + profil (annulé si le profil échoue)
- [x] Endpoint `POST /auth/login`
- [x] Endpoint `POST /auth/logout` (révoque la session côté Supabase)
- [x] Endpoint `GET /auth/me`
- [x] Middleware `requireUser` / `requireOwnerOrAdmin` (utilisé sur PATCH / DELETE des profils)
- [x] Contenu des formulaires fourni par l'API : `GET /auth/form/login`, `GET /auth/form/register`
- [ ] Décider : email de confirmation à l'inscription ? (désactivé pour l'instant)
- [x] Stream réservé aux connectés : option `STREAM_REQUIRE_AUTH=true` dans le `.env` (public par défaut)
- [ ] Décider : public ou connectés uniquement ?

---

## mobenhab — Storage et ingestion (contenu + visuels)

### `storage/`
- [x] Mettre en place le stockage des fichiers (Supabase) → bucket `nuitdelinfo`, voir `storage/bucket.ts`
- [x] Gérer l'upload et la lecture des assets (Wagon)
- [x] Servir les assets par URL pour que le front puisse les afficher

### `ingestion/`
- [x] Lister les sources autorisées (open source, licences compatibles) → Wikipédia fr, `ingestion/sources.ts`
- [x] Écrire un script de récupération du contenu des sources → `ingestion/parser.ts`
- [x] Transformer le contenu en wagons/objets/sources et l'insérer en DB → `ingestion/run.ts` (le front lit ces tables, pas pages/blocs)
- [x] Gérer la mise à jour (ne pas tout réimporter à chaque fois)

### Ingestion des données visuelles (images, assets Wagon)
- [x] Récupérer les images/visuels des sources (vérifier la licence de chaque visuel) → seulement PD / CC0 / CC BY / CC BY-SA
- [x] Valider le format et la taille (png, jpg, webp, svg…) et rejeter le reste → `storage/imageProcessor.ts`
- [x] Optimiser : redimensionner, compresser, générer des miniatures
- [x] Stocker le fichier dans `storage/` et enregistrer ses métadonnées en DB (URL, dimensions, source, licence, texte alternatif)
- [x] Éviter les doublons (hash du fichier) → chemin `images/<sha256>.<ext>`
- [x] Rattacher chaque visuel à son bloc `image` (`media_assets.block_id`) → `ingestion/pages.ts`

---

### État au 04/12 (mobenhab)
- [x] Base remplie : 4 wagons réels (2006-2025), 12 objets, 12 sources (`npx tsx src/backend/ingestion/run.ts`)
- [x] `conducteur.glb` envoyé à la racine du bucket `modeles` (depuis `design/chauffeur_train/`)
- [x] `wagon.glb` envoyé à la racine du bucket `modeles` (depuis `design/wagon_origin/`, 20 × 5 × 3 m, conforme)
- [x] Images des objets : 10 sur 12 importées (AlphaGo et vaccins à ARN : pas d'image libre sur Wikipédia)
- [ ] Front : lire `image_url` / `image_thumb_url` et afficher `image_credit` (obligatoire pour les licences CC BY)
- [ ] Faire relire `ingestion/sources.ts` (noms, années, inventeurs, titres des wagons 2 à 4)
- [ ] Remplir `wagons.modele_path` = `wagon.glb` pour que le front charge le wagon
- [ ] Wagons futurs (2027-2046) : contenu imaginé, à écrire à part et à présenter comme de la fiction

> ⚠️ Deux modèles de données coexistent, à trancher en équipe :
> - le front (branche `wassim`) lit directement `wagons` / `objets` / `sources` dans Supabase
>   (clé publique, lecture seule) : c'est là que l'ingestion écrit aujourd'hui, images comprises (colonnes `image_*` de `objets`) ;
> - l'API (mobenais) streame `pages` / `blocks` / `media_assets` en SSE : l'ingestion ne les remplit pas encore.
> → L'ingestion remplit maintenant les DEUX : `run.ts` écrit `wagons` / `objets` / `sources`, puis `pages.ts` en génère
>   une page par objet (slug `musee-*`) dans `pages` / `blocks` / `media_assets`. Reste à choisir ce que le front utilise.

## Points de synchro entre vous deux
- [x] Forme du `content` (jsonb) proposée : `section` → `{ title, level? }`, `text` → `{ text }`, `image` → `{ caption? }` (`BlockContent` dans `db/types.ts`, détail dans `db/README.md`)
- [x] mobenhab valide cette forme pour l'ingestion → utilisée par `ingestion/pages.ts`
- [x] Structure de la table des assets → `media_assets` (id, file_hash, storage_path, public_url, mime_type, width, height, source_url, license, alt_text, block_id)
- [x] Lien entre un bloc `image` et son asset → `media_assets.block_id`, l'API joint l'asset au bloc dans le stream
- [x] Le stream et l'auth passent par cookie (EventSource envoie les cookies, pas les headers)
- [ ] Hébergement : servir front et API sous le même domaine (sinon les cookies de session ne passent pas)
- [ ] Test de bout en bout : source importée → page streamée → affichage dans le front
