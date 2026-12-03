// Vraie API — lancer : npm run api
//
// Variables d'environnement (.env) :
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY   (obligatoires)
//   API_PORT               port d'écoute                 (défaut 3000)
//   API_HOST               interface d'écoute            (défaut 127.0.0.1, mettre 0.0.0.0 pour exposer)
//   FRONTEND_ORIGIN        origine(s) du front autorisées en CORS, séparées par des virgules
//                          ex. http://localhost:5173   (inutile si le front est servi par la même origine)
//   STREAM_BLOCK_DELAY_MS  pause entre deux blocs du stream (défaut 0)
//   NODE_ENV=production    ajoute le flag Secure aux cookies (HTTPS obligatoire)

import 'dotenv/config'
import { createServer } from 'node:http'
import { handleApi, notFound } from './app'

const PORT = Number(process.env.API_PORT ?? 3000)
const HOST = process.env.API_HOST ?? '127.0.0.1'

const server = createServer(async (req, res) => {
  if (!(await handleApi(req, res))) notFound(req, res)
})

server.listen(PORT, HOST, () => {
  console.log(`API : http://${HOST}:${PORT}`)
})
