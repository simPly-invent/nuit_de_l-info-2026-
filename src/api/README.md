# API

Couche intermédiaire entre le frontend (`src/frontend`) et le backend (`src/backend`).

Rôle : **streamer le contenu des pages** vers le frontend.

- Reçoit la demande d'une page depuis le frontend
- Récupère le contenu auprès du backend (DB, storage)
- Le renvoie en flux, morceau par morceau (Server-Sent Events recommandé)

Format de message suggéré (un événement par bloc) :

```json
{ "type": "text" | "image" | "section" | "end", "data": ... }
```

> SSE suffit tant que le flux va du serveur vers le client. Passer en WebSocket
> seulement si le front doit aussi envoyer des messages en continu (chat, etc.).
