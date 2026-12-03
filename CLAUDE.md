# Contexte du projet

## Le sujet
Nuit de l'Info 2026 : **« Le musée des réussites de l'Humanité 2006-2046 »**.
On revient d'un voyage en 2046 et on crée un musée ouvert à tous et accessible.

Le musée a deux parties :
- **2006-2026 : inventions RÉELLES.** Chacune a des sources vérifiables. Ne jamais inventer une source ni un fait.
- **2027-2046 : inventions IMAGINÉES.** Elles sont assumées comme fiction et toujours présentées comme telles à l'écran. Ne jamais les faire passer pour réelles.

## Direction artistique : le TRAIN, style rétro ferroviaire
- Le musée est un train de 8 wagons (une époque de 5 ans chacun), visité en 3D à la première personne.
- **Couleurs (et rien d'autre)** : crème `#EFE6D3`, vert wagon `#1E4A38`, rouge `#B8432A`, ambre `#F2B33D`, noir `#1B1B18`. Plus `#151A17` (fond du tableau des départs) et `#F8F2E4` (fond du billet). Elles sont définies dans `src/style.css` : les couleurs par défaut de Tailwind sont désactivées.
- **Polices** (servies en local via @fontsource) : Work Sans (texte), Space Mono (`font-mono`, tableaux et étiquettes), Big Shoulders Display en majuscules (`font-titre`, titres).
- **À éviter : un rendu « généré par IA »** : pas de dégradés, pas d'emojis, pas d'effet verre flouté, pas de coins très arrondis, pas d'ombres partout.
- Contraste : le rouge sur crème ne suffit pas pour du petit texte. Le réserver aux filets, bordures et contours de focus.

## Architecture
- **Front** (ma partie) : Vue 3 + Vite, en JavaScript (pas TypeScript), Tailwind CSS v4, Vue Router, déployé sur Vercel.
  - 3D : **TresJS v5** (`@tresjs/core` + `@tresjs/cientos`, sur Three.js), à la première personne. On doit pouvoir **se déplacer dans le train et cliquer sur les objets**, à la souris comme au doigt.
    - **Souris :** `PointerLockControls` (cientos), ZQSD/flèches, clic sur ce qui est sous le viseur.
    - **Tactile** (`pointer: coarse`) : glisser pour regarder, flèches à l'écran (`CroixDirection.vue`), toucher un objet.
    - **Code :** déplacement et visée par rayon dans `Visiteur.vue`. Les éléments visables portent `userData.cible`.
  - Les modèles `.glb` (wagon, objets et **conducteur en 3D**, faits sous Blender) viennent du bucket Supabase `modeles` (en mock, de `public/modeles/`). `ModeleOuForme.vue` affiche une forme simple si le modèle manque. Les dimensions attendues sont dans `SUPABASE.md`.
- **Le front ne fait qu'afficher les données.** Aucune fonctionnalité en plus, et les défis sont en pause. Le contenu du musée n'est jamais écrit en dur dans les composants : seuls les textes d'interface y sont.
- **Données** : **Supabase**, en lecture seule (aucun insert/update/delete), avec seulement la clé publishable, jamais la clé secrète / service_role. Tables `wagons`, `objets`, `sources` : voir `SUPABASE.md`.
- Le front ne parle aux données **que via `src/api.js`** (client dans `src/supabase.js`) :
  - `USE_MOCK = true` → `src/mock.js`, qui imite les tables et les réponses `{ data, error }` de Supabase ; `USE_MOCK = false` → Supabase (`.env`).
  - Les conversions colonnes → format des composants se font dans `api.js`. Si `error` est rempli, une erreur est lancée et la page affiche son état d'erreur.
  - `getWagons()` (triés par `ordre`), `getWagon(id)` (+ `modele` + `objets` avec `position` `[x, y, z]`), `getObjet(id)` (+ `sources`).
- Pages : `/` la Gare (nom, une phrase, « Monter à bord », tableau des départs), `/wagon/:id` (scène plein écran, barre du haut, billet d'exposition, liste des objets pour le clavier).
- Commandes : `npm run dev`, `npm run build`.

## Défis (en pause pour l'instant)
- **Mascotte** (CESI) : le conducteur est un modèle 3D Blender (`conducteur.glb`), placé dans chaque wagon par `Conducteur.vue`, sans logique pour l'instant.
- **Casse-site** (Capgemini), **Eurotunnel** (mode traversée hors ligne, en FR/EN), **DocAgent** (RAG, Quicky Prime), **Casino** (CGI).

## Façon de travailler
Je suis débutant :
- code simple et lisible, composants courts, sans sur-ingénierie ;
- commentaires en français, seulement là où c'est utile (logique pas évidente, endroit à modifier plus tard), courts ;
- supprimer les fichiers qui ne servent plus ;
- explique chaque changement simplement.

## Règles à toujours respecter
- **Accessibilité** : labels sur les champs, contrastes suffisants, tout utilisable au clavier, animations désactivées ou réduites avec `prefers-reduced-motion` (règle globale dans `src/style.css`). La scène 3D a toujours un équivalent HTML utilisable au clavier : le bouton « Liste des objets ».
- **Droit d'auteur** : aucun personnage protégé (mascotte, illustrations, textes : uniquement des créations originales).
- **Argent** : aucune vraie somme d'argent.
- **Sources** : uniquement des sources légales : Wikipedia, Gallica, HAL, arXiv, Project Gutenberg.
