// Serveur de TEST : la vraie API (../app) + une page HTML pour tout tester à la main.
// Lancer : npm run api:test   puis ouvrir http://localhost:3001
// Jetable : supprimer le dossier test/ quand le front sera prêt.
//
// ⚠️ Utilise la clé service_role : écoute uniquement sur localhost.

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { handleApi, notFound } from '../app'

const PORT = Number(process.env.TEST_PORT ?? 3001)
const HOST = '127.0.0.1'

const server = createServer(async (req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    const html = await readFile(join(__dirname, 'index.html'), 'utf-8')
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    return res.end(html)
  }
  if (!(await handleApi(req, res))) notFound(req, res)
})

server.listen(PORT, HOST, () => {
  console.log(`Serveur de test : http://localhost:${PORT}`)
})
