# Backend

Source de toutes les données affichées par le frontend (via `src/api`, jamais en direct).

- `db/` : base de données (utilisateurs, pages, blocs de contenu)
- `storage/` : stockage des assets (Wagon)
- `ingestion/` : récupération du contenu des sources et import en DB

Flux : `backend → api (stream) → frontend (affichage)`
