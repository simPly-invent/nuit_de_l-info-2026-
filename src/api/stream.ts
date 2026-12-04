// Stream SSE d'une page : GET /pages/:slug/stream
//
// Chaque message est un JSON  { "type": ..., "data": ... }  (événement SSE par défaut,
// donc lisible avec `es.onmessage`) :
//   { type: 'page',  data: { id, slug, title, source_url, updated_at } }   ← toujours en premier
//   { type: 'text' | 'image' | 'section' | …, data: { id, position, content, asset } }  ← un par bloc
//   { type: 'end',   data: { blocks: <nombre envoyé> } }                    ← fin normale
//   { type: 'error', data: { status, message } }                           ← page introuvable, erreur
//
// ⚠️ Côté front : appeler es.close() à la réception de 'end' ou 'error',
// sinon EventSource se reconnecte automatiquement et relance le stream.

import type { IncomingMessage, ServerResponse } from 'node:http'
import { getPageBlocks, getPageBySlug } from '../backend/db'

/** Pause entre deux blocs (ms) pour un affichage progressif. 0 = tout d'un coup. */
const BLOCK_DELAY_MS = Number(process.env.STREAM_BLOCK_DELAY_MS ?? 0)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function streamPage(
  req: IncomingMessage,
  res: ServerResponse,
  slug: string,
  extraHeaders: Record<string, string | string[]> = {},
) {
  let closed = false
  req.on('close', () => {
    closed = true
  })

  res.writeHead(200, {
    ...extraHeaders,
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // désactive le buffering derrière un proxy nginx
  })

  const emit = (type: string, data: unknown) => {
    if (!closed) res.write(`data: ${JSON.stringify({ type, data })}\n\n`)
  }

  try {
    const page = await getPageBySlug(slug)
    if (!page) {
      emit('error', { status: 404, message: 'Page introuvable' })
      return
    }
    emit('page', page)

    const blocks = await getPageBlocks(page.id)
    let sent = 0
    for (const block of blocks) {
      if (closed) return // le client est parti : on arrête
      emit(block.type, { id: block.id, position: block.position, content: block.content, asset: block.asset })
      sent++
      if (BLOCK_DELAY_MS > 0) await sleep(BLOCK_DELAY_MS)
    }
    emit('end', { blocks: sent })
  } catch (e) {
    console.error('Erreur pendant le stream :', e)
    emit('error', { status: 500, message: 'Erreur serveur' })
  } finally {
    if (!closed) res.end()
  }
}
