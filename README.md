# Musée-Train 2046

Projet de la Nuit de l'Info 2026 : **« Le musée des réussites de l'Humanité 2006-2046 »**.

- **Site en ligne :** https://simply-invent.github.io/nuit_de_l-info-2026-/
- **Dépôt GitHub :** https://github.com/simPly-invent/nuit_de_l-info-2026-

## Le projet en bref

Le musée est un **train** que l'on visite en 3D, à la première personne. Chacun des **8 wagons** couvre 5 ans, de 2006 à 2046 : les 4 premiers racontent des réussites réelles, les 4 suivants imaginent celles de demain. Chaque wagon a son propre décor, de son époque.

Dans chaque wagon :

- **Les inventions** sont exposées sur des colonnes grecques éclairées par un projecteur, chacune avec un modèle 3D animé. Un clic ouvre son **billet** : description, inventeurs, sources.
- **Le chef de bord**, la mascotte, accompagne la visite. Il commente les objets, raconte des anecdotes, et répond aux questions dans un **chat**.
- **Par les fenêtres**, le paysage défile. Le train alterne 10 s dehors et 10 s dans un tunnel, sous la mer à partir de 2027 : le site passe en thème sombre, et à mi-tunnel il passe la **frontière**, ce qui change la langue entre le français et l'anglais.
- **On passe d'un wagon à l'autre** en marchant jusqu'aux portes, sans écran de chargement.

Si le réseau tombe, un **jeu hors ligne** prend le relais (voir plus bas).

## Défi Eurostar : ergonomie, accessibilité et mode dégradé

### Ergonomie

- **Sur ordinateur :** un clic sur la scène pour entrer, ZQSD ou les flèches pour avancer, la souris pour regarder, un clic quand le viseur est sur un objet ou une porte. Échap libère la souris.
- **Sur écran tactile :** on glisse le doigt pour regarder, des flèches à l'écran font avancer, et on touche un objet pour ouvrir son billet.
- **Un vrai voyage :** marcher jusqu'au bout du wagon fait passer dans le suivant. Les wagons voisins sont préchargés pendant la visite, donc on n'attend jamais. Le décor, la souris capturée et le paysage restent en place d'un wagon à l'autre.
- **Les repères :** une barre en haut donne le wagon, l'époque, la partie réelle ou imaginée, la liste des objets, et permet de descendre en gare.

### Accessibilité

- **Tout est faisable sans la 3D :** le bouton « Liste des objets » donne au clavier les mêmes billets et l'accès aux wagons voisins.
- **Pour les lecteurs d'écran :** les fenêtres (billet, liste, chat) sont de vrais dialogues, les messages du chef de bord sont annoncés au fur et à mesure (`aria-live`), et chaque bouton a un nom explicite.
- **Deux langues :** français et anglais. La langue change au passage de la frontière, et l'attribut `lang` de la page suit.
- **Les couleurs :** un thème clair et un thème sombre contrastés, avec une bascule en fondu.
- **Le mouvement :** le réglage « réduire les animations » de l'appareil coupe les transitions et le tremblement du tunnel sous la mer.
- **La mascotte se règle :** elle peut devenir discrète ou se taire complètement (voir le défi CESI).

### Mode dégradé

| Situation | Ce que fait le site |
| --- | --- |
| Pas de 3D (WebGL bloqué, vieille carte graphique) | Un message remplace la scène et propose la liste des objets. |
| Un modèle 3D manque ou ne se charge pas | Une forme simple le remplace : wagon de secours, socle, cube… |
| Réseau coupé, base injoignable, erreur 5xx | Le jeu **Hors ligne express** s'ouvre aussitôt par-dessus le site. |
| Site rechargé sans réseau | Un service worker (`public/sw.js`) garde une copie du site, qui s'ouvre et lance le jeu. |
| Wagon introuvable | Un message d'erreur, et un lien pour retourner en gare. |
| Service de traduction du chat indisponible | Le chat cherche quand même et répond en anglais. |
| Pas de base configurée | `USE_MOCK = true` dans `src/api.js` : le site tourne avec les données de `src/mock.js`. |

**Le jeu hors ligne** (`src/offline_game/`) : une locomotive composte des billets en fuyant des bugs HTTP (500, 503, 408, 404). Tout est dans le code (pixel art, sons synthétisés), donc rien n'est à télécharger au moment de la coupure.
- **Détection :** toutes les 4 s, et aussitôt que le Wi-Fi change.
- **Pour tester :** ajouter `?jeu` à l'adresse, taper `lancerJeuHorsLigne()` dans la console, ou couper le réseau (DevTools → Network → Offline).
- **Commandes :** flèches, ZQSD ou WASD ; P pour la pause, M pour le son, Échap pour fermer. Une manette est acceptée.

## Défi CESI : mascotte

**Le concept :** le **chef de bord** du Musée-Train. Son buste 3D animé est en bas à gauche de l'écran : il parle quand il a quelque chose à dire et fait la sieste quand on le fait taire. Il guide la visite comme un contrôleur bienveillant : il accueille, présente les inventions, glisse des anecdotes, annonce les frontières et les turbulences, et répond aux questions.

**Les situations qui le font intervenir**, et comment les reproduire vite. Ouvrir un wagon, par exemple `/wagon/1`, et cliquer sur la scène pour entrer :

1. **Arrivée dans un wagon :** un message d'accueil s'affiche dès l'ouverture d'un wagon.
2. **Un objet visé :** garder le viseur 1 s sur une invention. Il annonce son nom, son année et un résumé.
3. **L'inactivité :** ne plus bouger pendant 5 s. Il glisse une anecdote, et relance toutes les 45 s.
4. **Une porte bloquée :** marcher jusqu'à la porte du fond sans avoir regardé aucun objet. Il refuse de laisser passer tant qu'on n'a pas découvert au moins une invention.
5. **La frontière :** attendre le premier tunnel, environ 10 s après l'arrivée. À mi-tunnel, il annonce l'arrivée au Royaume-Uni (ou en France), et le site change de langue.
6. **Les turbulences :** dans un wagon de 2027 ou après (par exemple `/wagon/5`), au premier tunnel sous la mer, l'écran tremble et il prévient : « Attention, nous plongeons sous la mer… ».

**Régler ou couper l'intrusion :** un clic sur son portrait ouvre le choix de son humeur, qui est gardé d'une visite à l'autre :

- **Bavard** (par défaut) : il intervient dans toutes les situations ci-dessus.
- **Discret** : plus d'accueil ni d'anecdotes. Il présente encore chaque objet une fois, et annonce la porte bloquée, la frontière et les turbulences.
- **Silencieux** : il fait la sieste (« Zz »). Plus aucun message, et plus de porte bloquée.

Le tremblement se coupe avec le réglage « réduire les animations » de l'appareil.

**Bonus : le chat.** Le bouton « 💬 Poser une question », au-dessus du chef de bord, ouvre un chat : on lui pose une question sur les inventions, il répond à partir de notre corpus (RAG) et cite sa source. Essayer par exemple « Comment fonctionnent les abeilles robots ? ». Échap ferme le chat.

## Défi Quicky Prime : architecture et technologies

Démonstration en ligne : https://simply-invent.github.io/nuit_de_l-info-2026-/

```
                 ┌───────────────────────── Navigateur ─────────────────────────┐
 Blender ──.glb──►  Site Vue 3 + TresJS (three.js)                               │
 (design/)       │   ├─ scène 3D des wagons, objets, paysage, mascotte           │
                 │   ├─ RAG du chat (index BM25 de data/processed)               │
                 │   └─ jeu hors ligne + service worker                          │
                 └───────┬──────────────────────────────────────────────────────┘
                         │ lecture seule (clé publique)
                 ┌───────▼──────────────┐         ┌───────────────────────────────┐
                 │ Supabase             │         │ RAG Python (src/indexing,     │
                 │  Postgres : wagons,  │         │ searching, answering)         │
                 │  objets, sources     │         │ data/raw ──► data/processed   │
                 │  Storage : modèles   │         │ (index BM25 + vecteurs)       │
                 └──────────────────────┘         └───────────────────────────────┘
```

| Partie | Technologies | Où |
| --- | --- | --- |
| Site | Vue 3, Vite, Vue Router, Tailwind CSS v4 | `src/pages`, `src/components` |
| 3D | TresJS et three.js : modèles `.glb`, objets construits en code (`innovations3d.js`), paysage en parallaxe | `src/components`, `src/innovations3d.js` |
| Modèles 3D | Blender, scripts Python (`bpy`) : wagons, colonnes, chef de bord | `design/` |
| Données | Supabase : Postgres (`wagons`, `objets`, `sources`) et Storage (bucket `modeles`) | `src/api.js`, [`SUPABASE.md`](SUPABASE.md) |
| RAG | Python 3.13 et uv, bm25s, sentence-transformers (`multilingual-e5-small`), Qwen3-0.6B, translate | `src/indexing`, `src/searching`, `src/answering`, `data/` |
| Chat | Dans le navigateur : la même recherche BM25 sur l'index du RAG, avec réponse par extraits. En option : le serveur Python (`src/serveur_rag.py`) et les réponses rédigées par Qwen | `src/rag.js`, `src/ragLocal.js`, `src/ragIndex.js` |
| API du back | TypeScript, `node:http`, lancé avec `tsx` | `src/api`, `src/backend` |
| Hors ligne | Canvas 2D, Web Audio, service worker | `src/offline_game`, `public/sw.js` |
| Déploiement | GitHub Actions → GitHub Pages ; Vercel possible | `.github/workflows/pages.yml`, `vercel.json` |

**Le chat sans serveur :** le RAG de l'équipe construit son index en Python. Le site lit cet index directement dans le navigateur et refait la même recherche BM25 : le chat marche donc aussi sur le site déployé, qui est statique. La question est traduite en anglais (la langue des textes), et la réponse est faite des phrases les plus pertinentes, retraduites, avec leur source.

## Lancer le projet

Il faut [Node.js](https://nodejs.org) **22** (au minimum 20.19). Sans droits administrateur, il s'installe avec [nvm](https://github.com/nvm-sh/nvm) : `nvm install 22`.

```bash
npm install     # une seule fois
npm run dev     # le site : http://localhost:5173
```

1. Copier `.env.example` en `.env`, et remplir `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`. Le SQL des tables et les règles des modèles sont dans [`SUPABASE.md`](SUPABASE.md).
2. Ne mettre que la clé **publishable** dans le front, jamais la clé secrète (`service_role`).

Commandes du back : `npm run api`, `npm run api:test`, `npm run typecheck`, `npm run db:seed`, `npm run db:test`.

### Le RAG (Python)

Il faut [uv](https://docs.astral.sh/uv/).

```bash
uv sync                                                # dépendances
uv run python -m src index                             # indexe data/raw → data/processed
uv run python -m src answer_french "votre question"    # ou answer_english "your query"
```

- **Quand le corpus change :** relancer l'indexation après chaque modification de `data/raw` (fichiers `.md` et `.txt`), puis commiter `data/processed`. Le chat du site utilise cet index.
- **Pour un chat qui répond avec Qwen en local :** lancer `uv run python -m src.serveur_rag`, et mettre `VITE_RAG_URL=/rag` dans `.env.local`.

## Déployer

- **GitHub Pages :** chaque push sur `main` construit et publie le site. Il faut l'activer une fois :
  1. **Settings → Pages → Source : GitHub Actions**.
  2. Ajouter les secrets `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (**Settings → Secrets and variables → Actions**).
- **Vercel :** importer le dépôt, puis ajouter les deux mêmes variables d'environnement. `vercel.json` permet de recharger directement une adresse comme `/wagon/3`.
