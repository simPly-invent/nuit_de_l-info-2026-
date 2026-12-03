# TODO — Backend

Flux cible : `backend → api (stream SSE) → frontend (affichage)`

> Le RAG n'est pas utilisé pour l'instant.

## Commun (à décider ensemble en premier)

- [ ] Choisir la stack backend (langage, framework)
- [ ] Initialiser le projet (`package.json` / `requirements.txt`, lint, `.gitignore`)
- [ ] Fixer le format des messages streamés : `{ "type": "text" | "image" | "section" | "end", "data": ... }`
- [ ] Définir le schéma de données d'une « page » (blocs, ordre, assets liés)

### Hébergement : **Supabase** ✅ (choisi)

Supabase fournit tout (offre gratuite, quotas à surveiller) :
- **DB** : PostgreSQL → pages, blocs, users, assets
- **Storage** : Supabase Storage → fichiers (assets Wagon, images)
- **Auth** : Supabase Auth → login

- [ ] Créer le projet Supabase et inviter l'autre membre
- [ ] Mettre `SUPABASE_URL` et les clés dans un `.env` (jamais commité) + un `.env.example`
- [ ] ⚠️ La clé `service_role` reste côté backend uniquement, jamais dans le front
- [ ] Activer les Row Level Security (RLS) sur les tables

---

## mobenais — DB, streaming et login

### `db/`
- [ ] Mettre en place la base de données (Supabase)
- [ ] Créer le schéma : utilisateurs, pages, blocs de contenu
- [ ] Écrire les fonctions d'accès (lecture d'une page, de ses blocs)
- [ ] Ajouter un jeu de données de test (seed)

### Streaming (lien avec `src/api`)
- [ ] Endpoint SSE : `GET /pages/:id/stream`
- [ ] Envoyer les blocs d'une page un par un, puis un message `end`
- [ ] Gérer les erreurs et la déconnexion du client
- [ ] Tester avec `curl -N` ou une page HTML minimale avec `EventSource`

### Login / authentification
- [ ] Utiliser Supabase Auth (email + mot de passe ; hash géré par Supabase)
- [ ] Stocker la session côté backend dans un cookie httpOnly (compatible avec EventSource)
- [ ] Endpoint `POST /auth/register` : création de compte via Supabase Auth
- [ ] Endpoint `POST /auth/login` : vérification des identifiants, création de la session/du token
- [ ] Endpoint `POST /auth/logout`
- [ ] Endpoint `GET /auth/me` : renvoie l'utilisateur connecté
- [ ] Middleware qui protège les routes (dont `/pages/:id/stream` si besoin)
- [ ] Contenu de la page de login fourni par l'API (le front ne fait qu'afficher le formulaire et envoyer les champs)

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
- [ ] Stocker le fichier dans `storage/` et enregistrer ses métadonnées en DB (URL, dimensions, source, licence, texte alternatif)
- [x] Éviter les doublons (hash du fichier) → chemin `images/<sha256>.<ext>`
- [ ] Rattacher chaque visuel à son bloc `image` dans la page

---

### État au 04/12 (mobenhab)
- [x] Base remplie : 4 wagons réels (2006-2025), 12 objets, 12 sources (`npx tsx src/backend/ingestion/run.ts`)
- [x] `conducteur.glb` envoyé à la racine du bucket `modeles` (depuis `design/chauffeur_train/`)
- [ ] Images des objets : lancer `ingestion/objets_images.sql` dans Supabase (SQL Editor), puis relancer `run.ts`
- [ ] Front : lire `image_url` / `image_thumb_url` et afficher `image_credit` (obligatoire pour les licences CC BY)
- [ ] Faire relire `ingestion/sources.ts` (noms, années, inventeurs, titres des wagons 2 à 4)
- [ ] Modèle du wagon : `design/wagon_origin/wagon_origin.glb` ne respecte pas le format attendu par le front
      (mesuré : 3 m × 14 m le long de Z, de z = 0 à 14 ; attendu : 20 m × 5 m le long de X, centré). À réexporter avant upload.
- [ ] Wagons futurs (2027-2046) : contenu imaginé, à écrire à part et à présenter comme de la fiction

> ⚠️ Changement d'architecture : le front lit directement les tables `wagons` / `objets` / `sources`
> dans Supabase (clé publique, lecture seule, voir SUPABASE.md sur la branche `wassim`).
> Les tables `pages` / `blocks`, la table `assets` et le stream SSE ci-dessous ne sont pas utilisés
> pour l'instant : à confirmer avec l'équipe avant de les développer.

## Points de synchro entre vous deux
- [ ] mobenais ↔ mobenhab : format des blocs insérés en DB par l'ingestion
- [ ] Structure de la table des assets (id, URL, dimensions, source, licence, alt, hash)
- [ ] Lien entre un bloc `image` et l'URL de l'asset dans le storage
- [ ] Le stream vérifie-t-il que l'utilisateur est connecté ? (EventSource envoie les cookies, pas les headers → privilégier le cookie)
- [ ] Test de bout en bout : source importée → page streamée → affichage dans le front
