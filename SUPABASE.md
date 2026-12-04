# Supabase : guide pour l'équipe back

Le front du Musée-Train lit **3 tables** (`wagons`, `objets`, `sources`) et **1 bucket** de fichiers 3D (`modeles`, pour les wagons et les objets faits sous Blender).
Il ne fait **que lire** : aucune insertion, modification ou suppression depuis le site.

Toutes les requêtes SQL ci-dessous se lancent dans le tableau de bord Supabase : **SQL Editor → New query**.

---

## 1. Créer les 3 tables

```sql
-- Les wagons du train (une époque de 5 ans chacun)
create table public.wagons (
  id      bigint generated always as identity primary key,
  debut   integer not null,                                   -- ex : 2006
  fin     integer not null,                                   -- ex : 2010
  titre   text    not null,
  periode text    not null check (periode in ('reel', 'futur')),
  ordre   integer not null,                                   -- place dans le train : 1, 2, 3...
  modele_path text                                            -- chemin du .glb du wagon dans le bucket "modeles", ou vide
);

-- Les objets exposés dans les wagons
create table public.objets (
  id          bigint generated always as identity primary key,
  wagon_id    bigint  not null references public.wagons (id) on delete cascade,
  nom         text    not null,
  annee       integer not null,
  inventeurs  text[]  not null default '{}',                  -- liste de noms
  description text,
  periode     text    not null check (periode in ('reel', 'futur')),
  modele_path text,                                           -- chemin du .glb dans le bucket "modeles", ou vide
  position_x  real    not null default 0,
  position_y  real    not null default 0,
  position_z  real    not null default 0
);

-- Les sources de chaque objet (seulement pour les objets réels)
create table public.sources (
  id       bigint generated always as identity primary key,
  objet_id bigint not null references public.objets (id) on delete cascade,
  title    text   not null,
  url      text   not null
);

-- Index sur les liens entre tables (rend les lectures plus rapides)
create index on public.objets (wagon_id);
create index on public.sources (objet_id);
```

Si la table `wagons` existe déjà : `alter table public.wagons add column modele_path text;`

**À savoir pour remplir les tables :**

- `periode` vaut `'reel'` (2006-2026, avec sources vérifiables) ou `'futur'` (2027-2046, inventions imaginées, sans source). Un objet a la même période que son wagon.
- `inventeurs` est une liste. En SQL : `array['Emmanuelle Charpentier', 'Jennifer Doudna']`. Dans l'éditeur de tables : `{"Emmanuelle Charpentier","Jennifer Doudna"}`.
- `position_x`, `position_y`, `position_z` : où l'objet est posé dans le wagon (en mètres, voir les dimensions au §3) :
  - x va de -10 (porte arrière) à 10 (porte du fond), y = 0 (le sol), z va de -2.5 à 2.5 (d'une paroi à l'autre) ;
  - pour 3 objets le long des parois : `(-5, 0, -1.6)`, `(0, 0, 1.6)`, `(5, 0, -1.6)`.
- `modele_path` (wagons et objets) est le chemin du fichier dans le bucket `modeles`, par exemple `wagon-1/lhc.glb`. S'il est vide ou introuvable, le front affiche une forme simple à la place.
- **Wagons** : un fichier par époque, `wagon-1.glb` … `wagon-8.glb` (même wagon, décor différent), fabriqués depuis `design/wagon_origin/wagon_origin.glb` et les textures de `design/wagon_origin/textures/epoques/` par `python3 design/wagon_origin/exporter_wagons_epoques.py <dossier>`. Le wagon d'`ordre` N utilise `wagon-N.glb`. Quand le wagon ou les textures changent : relancer le script et renvoyer les 8 fichiers dans le bucket, sous les mêmes noms.
- **Image d'un objet (facultatif)** : les colonnes `image_url`, `image_credit`, `image_source_url`… s'ajoutent avec `src/backend/ingestion/objets_images.sql` (branche back). Le billet affiche l'image `image_url` **seulement si `image_credit` est rempli** (« Auteur, licence, via Wikimedia Commons » : la licence oblige à l'afficher), avec un lien vers `image_source_url`. L'image doit être dans un bucket **public** (`nuitdelinfo`).

**Exemple d'ajout :**

```sql
insert into public.wagons (debut, fin, titre, periode, ordre)
values (2006, 2010, 'De l''infiniment petit à l''infiniment grand', 'reel', 1);

insert into public.objets (wagon_id, nom, annee, inventeurs, description, periode, position_x, position_y, position_z)
values (
  (select id from public.wagons where ordre = 1),
  'Le Grand collisionneur de hadrons (LHC)', 2008, array['CERN'],
  'Mis en service en 2008, le LHC est le plus grand accélérateur de particules du monde.',
  'reel', 0, 0, 0.4
);

insert into public.sources (objet_id, title, url)
values (
  (select id from public.objets where nom = 'Le Grand collisionneur de hadrons (LHC)'),
  'Grand collisionneur de hadrons — Wikipédia',
  'https://fr.wikipedia.org/wiki/Grand_collisionneur_de_hadrons'
);
```

(En SQL, une apostrophe dans un texte s'écrit `''` : `l''infiniment`.)

**Pour visiter le train en entier** (8 wagons, de 2006 à 2046) : lancer [`supabase/demo.sql`](supabase/demo.sql) dans le SQL Editor. Il ajoute les 4 wagons du futur et leurs inventions imaginées, et corrige deux détails de la base. On peut le relancer sans risque : rien n'est ajouté en double.

**Traductions anglaises** (le site passe en anglais à la frontière, dans le tunnel) : colonnes `titre_en` (wagons), `nom_en` et `description_en` (objets), ajoutées et remplies par [`supabase/traductions.sql`](supabase/traductions.sql). Une colonne vide = le français s'affiche. Pour un nouvel objet, remplir aussi ses colonnes `_en`. Le `nom` français reste obligatoire : le site s'en sert pour choisir le modèle 3D de l'objet.

---

## 2. Sécurité : lecture seule pour tout le monde (RLS)

```sql
-- Active la sécurité ligne par ligne (RLS) sur les 3 tables
alter table public.wagons  enable row level security;
alter table public.objets  enable row level security;
alter table public.sources enable row level security;

-- Une seule règle par table : tout le monde peut LIRE
create policy "Lecture pour tout le monde" on public.wagons
  for select to anon, authenticated using (true);

create policy "Lecture pour tout le monde" on public.objets
  for select to anon, authenticated using (true);

create policy "Lecture pour tout le monde" on public.sources
  for select to anon, authenticated using (true);

-- Donne le droit de lecture à l'API (souvent déjà fait par défaut, sans risque de le refaire)
grant select on public.wagons, public.objets, public.sources to anon, authenticated;
```

Comme il n'y a **aucune règle** pour `insert`, `update` ou `delete`, toute écriture avec la clé publique est refusée.
Pour remplir la base, utilisez le tableau de bord (Table Editor ou SQL Editor) ou un script côté serveur avec la clé secrète.

---

## 3. Le bucket public `modeles` (fichiers 3D .glb)

**Avec le tableau de bord :** Storage → **New bucket** → nom `modeles` → cocher **Public bucket** → Create.
Ensuite, on y dépose les fichiers `.glb` avec le bouton **Upload** (on peut créer des dossiers, par exemple `wagon-1/`).

**Ou en SQL :**

```sql
insert into storage.buckets (id, name, public)
values ('modeles', 'modeles', true);
```

Un bucket public donne à chaque fichier une adresse lisible par tous, sans connexion :
`https://<votre-projet>.supabase.co/storage/v1/object/public/modeles/wagon-1/lhc.glb`.
Le front construit cette adresse lui-même à partir de `modele_path`. Il suffit donc de mettre `wagon-1/lhc.glb` dans la colonne.

**Règles pour les modèles Blender** (le front se cale dessus) :

- Export : **glTF Binary (.glb)**, option « +Y Up » (par défaut), **sans compression Draco**. 1 unité = 1 mètre.
- **Wagon** : origine au centre du sol. Intérieur de 20 m de long sur l'axe X, 5 m de large (z de -2.5 à 2.5), 3 m sous plafond.
  - Porte du fond (→ wagon suivant) centrée en x = 10, porte arrière (→ wagon précédent) centrée en x = -10. Elles font environ 1,1 m de large et 2,2 m de haut.
  - Le visiteur entre près de la porte arrière, les yeux à 1,6 m, et regarde vers +X. Il reste dans x ∈ [-9.4, 9.4], z ∈ [-2.1, 2.1].
- **Objets** : origine à la base de l'objet (là où il touche le sol ou son socle), à l'échelle réelle. L'objet est posé exactement à sa `position`.
- **Conducteur** : un seul fichier, **`conducteur.glb` à la racine du bucket**. Il n'est pas dans le wagon : son buste s'affiche dans le HUD, en bas à gauche de l'écran. Origine entre les pieds, environ 2 m, il regarde vers l'avant (« -Y Forward » dans Blender, qui devient +Z en glTF). Les animations (`ConducteurAnime.vue`) utilisent les noms des morceaux du modèle (`TrainDriver`, `Head`, `Eye…`, `Moustache…`, `Cap…`, `Arm_-1`, `Hand_-1`…) : les garder si le modèle change.
- Pour tester un modèle sans Supabase, mettez le fichier dans `public/modeles/` du front, au même chemin que dans le bucket (`public/modeles/conducteur.glb`, `public/modeles/wagon-1/lhc.glb`…) : en mode mock, le front le lit là.
- Fichiers légers si possible (moins de 5 Mo chacun).

---

## 4. Les clés : laquelle va où ?

Dans **Project Settings → API Keys** :

| Clé | Où la mettre | Pourquoi |
| --- | --- | --- |
| **Publishable** (`sb_publishable_...`, ou l'ancienne clé `anon`) | dans le `.env` du front : `VITE_SUPABASE_PUBLISHABLE_KEY` | Elle est publique par nature. La base est protégée par les règles RLS ci-dessus. |
| **Secret** (`sb_secret_...`, ou l'ancienne clé `service_role`) | **JAMAIS dans le front.** Seulement côté serveur (back RAG, Edge Functions), dans une variable qui ne commence pas par `VITE_` | Elle ignore les règles RLS : avec elle, n'importe qui pourrait modifier ou supprimer toute la base. |

⚠️ Tout ce qui commence par `VITE_` est copié dans le code envoyé au navigateur, donc visible par tout le monde.
Si la clé secrète se retrouve dans le front ou sur GitHub par erreur : **régénérez-la immédiatement** dans le tableau de bord.

---

## 5. Ce que le front demande à Supabase

Pour info, ou pour tester dans le SQL Editor :

- **Liste des wagons :** `wagons` (id, debut, fin, titre, periode, ordre), triés par `ordre`.
- **Un wagon :** le wagon (+ modele_path) + ses `objets` (id, nom, annee, modele_path, position_x/y/z), triés par `annee`.
- **Un billet d'exposition :** l'objet (toutes ses colonnes, `select *` : id, nom, annee, periode, description et les colonnes image si elles existent) + ses `sources` (title, url).
