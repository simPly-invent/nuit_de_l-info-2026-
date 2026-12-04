// run.ts — importe les inventions de sources.ts dans les tables wagons / objets / sources,
// puis génère les pages streamées par l'API (pages / blocks / media_assets, voir pages.ts)
//
//   npx tsx src/backend/ingestion/run.ts            import normal
//   npx tsx src/backend/ingestion/run.ts --dry-run  affiche ce qui serait importé, sans rien écrire
//   npx tsx src/backend/ingestion/run.ts --force    réécrit aussi ce qui est déjà rempli
//
// Mise à jour : on peut relancer le script autant de fois qu'on veut.
//   - un wagon est retrouvé par son `ordre`, un objet par (wagon, nom)
//   - sans --force, on ne remplit que les champs vides (on ne touche pas aux textes corrigés à la main)
//   - une image déjà importée n'est pas retéléchargée, une source déjà liée n'est pas dupliquée
//
// ⚠️ Utilise la clé service_role : script à lancer côté serveur uniquement.

import { supabase } from '../db/client'
import { processAndUpload } from '../storage/imageProcessor'
import { syncPages } from './pages'
import { downloadImage, fetchArticle, fetchImageInfo } from './parser'
import { POSITIONS, WAGONS, type InventionSource, type WagonSource } from './sources'

const DRY_RUN = process.argv.includes('--dry-run')
const FORCE = process.argv.includes('--force')

type ObjetRow = {
  id: number
  description: string | null
  image_url?: string | null
}

const stats = { wagonsCrees: 0, objetsCrees: 0, objetsMisAJour: 0, images: 0, sources: 0, erreurs: 0 }

// ── Accès DB ────────────────────────────────────────────────────────────────

function check<T>(res: { data: T; error: { message: string } | null }, action: string): T {
  if (res.error) throw new Error(`Erreur base de données (${action}) : ${res.error.message}`)
  return res.data
}

/** Comme check, pour les requêtes .single() : la ligne est forcément là si pas d'erreur. */
function checkOne<T>(res: { data: T; error: { message: string } | null }, action: string): NonNullable<T> {
  const data = check(res, action)
  if (data === null || data === undefined) throw new Error(`Erreur base de données (${action}) : aucune ligne renvoyée`)
  return data
}

/** true si les colonnes de objets_images.sql ont été ajoutées. */
async function hasImageColumns(): Promise<boolean> {
  const { error } = await supabase.from('objets').select('image_url').limit(1)
  return !error
}

/** Id du wagon, créé s'il n'existe pas. null en --dry-run si le wagon n'existe pas. */
async function getOrCreateWagon(w: WagonSource): Promise<number | null> {
  const found = check(
    await supabase.from('wagons').select('id').eq('ordre', w.ordre).maybeSingle(),
    'lecture wagon',
  )
  if (found) return found.id
  console.log(`  + wagon ${w.ordre} (${w.debut}-${w.fin}) : ${w.titre}`)
  if (DRY_RUN) return null
  const created = checkOne(
    await supabase
      .from('wagons')
      .insert({ ordre: w.ordre, debut: w.debut, fin: w.fin, titre: w.titre, periode: 'reel' })
      .select('id')
      .single(),
    'création wagon',
  )
  stats.wagonsCrees++
  return created.id
}

async function findObjet(wagonId: number, nom: string, withImage: boolean): Promise<ObjetRow | null> {
  const columns = withImage ? 'id, description, image_url' : 'id, description'
  return check(
    await supabase.from('objets').select(columns).eq('wagon_id', wagonId).eq('nom', nom).maybeSingle(),
    'lecture objet',
  ) as ObjetRow | null
}

/** Lie la source à l'objet si elle ne l'est pas déjà. */
async function addSource(objetId: number, title: string, url: string): Promise<void> {
  const existing = check(
    await supabase.from('sources').select('id').eq('objet_id', objetId).eq('url', url).limit(1),
    'lecture source',
  )
  if ((existing ?? []).length > 0) return
  check(await supabase.from('sources').insert({ objet_id: objetId, title, url }), 'ajout source')
  stats.sources++
}

// ── Image ───────────────────────────────────────────────────────────────────

/** Télécharge, optimise et stocke l'image de l'article. null si pas d'image libre. */
async function importImage(file: string | null) {
  if (!file) return null
  const info = await fetchImageInfo(file)
  if (!info) {
    console.log(`    image ignorée (pas sur Commons ou licence non libre) : ${file}`)
    return null
  }
  if (DRY_RUN) {
    console.log(`    image : ${file} (${info.licence})`)
    return null
  }
  const stored = await processAndUpload(await downloadImage(info.downloadUrl))
  stats.images++
  return {
    image_url: stored.url,
    image_thumb_url: stored.thumbUrl,
    image_credit: info.credit,
    image_source_url: info.pageUrl,
    image_hash: stored.originalHash,
  }
}

// ── Import d'une invention ──────────────────────────────────────────────────

async function importInvention(wagonId: number | null, inv: InventionSource, slot: number, withImage: boolean) {
  const article = await fetchArticle(inv.wikipedia)
  const existing = wagonId === null ? null : await findObjet(wagonId, inv.nom, withImage)
  const [x, y, z] = POSITIONS[slot]

  console.log(`  ${existing ? '~' : '+'} ${inv.nom} (${inv.annee}) ← ${article.url}`)

  // Champs à écrire : tout pour un nouvel objet, seulement les champs vides sinon
  const fields: Record<string, unknown> = {}
  if (!existing || FORCE) {
    Object.assign(fields, {
      nom: inv.nom,
      annee: inv.annee,
      inventeurs: inv.inventeurs,
      periode: 'reel',
      position_x: x,
      position_y: y,
      position_z: z,
    })
  }
  if (!existing?.description || FORCE) fields.description = article.description
  if (withImage && (!existing?.image_url || FORCE)) {
    Object.assign(fields, await importImage(article.imageFile))
  }

  if (DRY_RUN || wagonId === null) return

  let objetId: number
  if (existing) {
    objetId = existing.id
    if (Object.keys(fields).length > 0) {
      check(await supabase.from('objets').update(fields).eq('id', objetId), 'mise à jour objet')
      stats.objetsMisAJour++
    }
  } else {
    const created = checkOne(
      await supabase.from('objets').insert({ ...fields, wagon_id: wagonId }).select('id').single(),
      'création objet',
    )
    objetId = created.id
    stats.objetsCrees++
  }

  await addSource(objetId, `${article.title} — Wikipédia`, article.url)
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`Ingestion${DRY_RUN ? ' (dry-run : rien ne sera écrit)' : ''}${FORCE ? ' (--force)' : ''}`)

  const withImage = await hasImageColumns()
  if (!withImage) {
    console.log('⚠️  Colonnes image absentes de `objets` : lancer ingestion/objets_images.sql dans Supabase.')
    console.log('    Les objets sont importés sans image.\n')
  }

  for (const wagon of WAGONS) {
    console.log(`\nWagon ${wagon.ordre} (${wagon.debut}-${wagon.fin})`)
    const wagonId = await getOrCreateWagon(wagon)
    for (const [slot, inv] of wagon.inventions.slice(0, POSITIONS.length).entries()) {
      try {
        await importInvention(wagonId, inv, slot, withImage)
      } catch (e) {
        // Une invention en échec ne bloque pas les autres
        stats.erreurs++
        console.error(`  ✗ ${inv.nom} : ${(e as Error).message}`)
      }
    }
  }

  // Pages streamées par l'API (pages / blocks / media_assets), générées depuis objets / sources
  console.log('\nPages (API)')
  const pages = await syncPages({ dryRun: DRY_RUN, force: FORCE })

  console.log('\nRésultat :', stats)
  console.log('Pages :', pages)
  if (stats.erreurs > 0) process.exitCode = 1
}

main().catch((e) => {
  console.error('Erreur inattendue :', e)
  process.exitCode = 1
})
