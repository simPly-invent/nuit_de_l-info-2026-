# API

Couche intermédiaire entre le frontend (`src/frontend`) et le backend (`src/backend`).
TypeScript + `node:http` (aucun framework), lancé avec `tsx`.

```bash
npm run api        # vraie API      → http://127.0.0.1:3000
npm run api:test   # API + page de test → http://localhost:3001
npm run typecheck  # vérification TypeScript
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `server.ts` | point d'entrée de la vraie API (port, host) |
| `app.ts` | toutes les routes, CORS, gestion des erreurs |
| `auth.ts` | login / register / logout / session (cookies httpOnly), `requireUser` |
| `stream.ts` | stream SSE d'une page |
| `http.ts` | utilitaires (JSON, cookies, réponses) |
| `test/` | page HTML de test — jetable |

## Variables d'environnement (`.env`)

| Variable | Défaut | Rôle |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | — | obligatoires |
| `API_PORT` | `3000` | port |
| `API_HOST` | `127.0.0.1` | `0.0.0.0` pour exposer sur le réseau |
| `FRONTEND_ORIGIN` | — | origine(s) du front autorisées en CORS, ex. `http://localhost:5173` |
| `STREAM_BLOCK_DELAY_MS` | `0` | pause entre deux blocs du stream |
| `STREAM_REQUIRE_AUTH` | `false` | `true` = stream réservé aux connectés (401 sinon) |
| `NODE_ENV=production` | — | cookies `Secure` (HTTPS obligatoire) |

## Routes

### Pages
| Méthode | Route | Réponse |
|---|---|---|
| GET | `/pages?limit=&offset=` | liste des pages `{ id, slug, title, source_url, updated_at }[]` |
| GET | `/pages/:slug` | infos d'une page (404 si inconnue) |
| GET | `/pages/:slug/stream` | **stream SSE** du contenu (voir plus bas) |

### Auth (session dans des cookies httpOnly)
| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/auth/form/login` · `/auth/form/register` | — | description du formulaire à afficher |
| POST | `/auth/register` | `{ email, password, username }` | 201 `{ id, email, profile }` + connecté |
| POST | `/auth/login` | `{ email, password }` | 200 `{ id, email, profile }` |
| POST | `/auth/logout` | — | 200 |
| GET | `/auth/me` | — | 200 `{ id, email, profile }` ou 401 |

### Profils
| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/users?limit=&offset=` | public |
| GET | `/api/users/:id` · `/api/users/by-username/:pseudo` | public |
| GET | `/api/username-taken/:pseudo` | public → `{ taken }` |
| PATCH | `/api/users/:id` `{ username?, avatar_url? }` | connecté, son profil (ou admin) |
| DELETE | `/api/users/:id` | connecté, son profil (ou admin) |

Erreurs : toujours `{ "error": "message" }` avec 400 / 401 / 403 / 404 / 409 / 500.

## Stream SSE — `GET /pages/:slug/stream`

Un message JSON par événement : `{ "type": ..., "data": ... }`

```
{ type: 'page',  data: { id, slug, title, source_url, updated_at } }   ← en premier
{ type: 'text' | 'image' | 'section' | …, data: { id, position, content, asset } }   ← un par bloc, dans l'ordre
{ type: 'end',   data: { blocks: 3 } }                                  ← fin
{ type: 'error', data: { status: 404, message: 'Page introuvable' } }   ← en cas de problème
```

`content` = le jsonb du bloc tel qu'en base. `asset` = l'image liée (`url`, `alt`, `width`, `height`, `license`…) ou `null`.

### Côté front

```js
const es = new EventSource(`${API}/pages/${slug}/stream`, { withCredentials: true })

es.onmessage = (e) => {
  const { type, data } = JSON.parse(e.data)
  if (type === 'end' || type === 'error') return es.close()  // ⚠️ indispensable, sinon reconnexion auto
  afficherBloc(type, data)
}
es.onerror = () => es.close()
```

Pour les autres appels, envoyer les cookies : `fetch(url, { credentials: 'include' })`.
`withCredentials` / `credentials` ne servent que si le front est sur une autre origine (alors renseigner `FRONTEND_ORIGIN`).

Le stream est public par défaut. `STREAM_REQUIRE_AUTH=true` le réserve aux connectés.

Données de démo : `npm run db:seed` (pages `demo-bienvenue` et `demo-guide`).
