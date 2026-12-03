# nuit_de_l-info-2026-

## Architecture

```
backend (db, storage, ingestion) ──► api ══stream══► frontend (affichage)
```

- **frontend** : simple affichage des données envoyées par l'API, aucune logique métier
- **api** : streame le contenu des pages (SSE) depuis le backend
- **backend** : données, assets, import du contenu des sources
