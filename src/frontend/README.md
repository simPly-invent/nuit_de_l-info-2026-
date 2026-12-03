# Frontend

**Affichage uniquement.** Le frontend ne contient aucune logique métier ni données en dur :
il ouvre un flux vers l'API et affiche les données au fur et à mesure qu'elles arrivent.

- Se connecte au flux exposé par `src/api` (SSE recommandé : `EventSource`)
- Chaque message reçu = un bloc de contenu à afficher (texte, image, section…)
- Aucun appel direct au backend
