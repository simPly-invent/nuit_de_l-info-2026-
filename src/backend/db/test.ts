// Test rapide de la couche DB (lecture seule) : npm run db:test
// Lancer `npm run db:seed` avant pour avoir des pages à lire.

import { supabase as supabase2 } from './client'
import { getPageBlocks, getPageBySlug, isUsernameTaken, listPages, listProfiles, supabase } from './index'

let failures = 0
function ok(label: string, condition: boolean, detail: unknown = '') {
  if (!condition) failures++
  console.log(`${condition ? '✔' : '✘'} ${label}`, detail)
}

async function main() {
  ok('client défini', supabase !== undefined)
  ok('singleton (deux imports = même objet)', supabase === supabase2)

  const { error: storageError } = await supabase.storage.listBuckets()
  ok('connexion + clé valides (storage)', !storageError, storageError?.message ?? '')

  for (const table of ['profiles', 'pages', 'blocks', 'media_assets']) {
    const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true })
    ok(`table ${table} accessible`, !error, error?.message ?? `${count} ligne(s)`)
  }

  ok('listProfiles', Array.isArray(await listProfiles(1)))
  ok('isUsernameTaken (pseudo inexistant)', (await isUsernameTaken('pseudo_qui_n_existe_pas')) === false)

  const pages = await listPages()
  ok('listPages', Array.isArray(pages), `${pages.length} page(s)`)
  ok('getPageBySlug (inexistante) → null', (await getPageBySlug('page-qui-n-existe-pas')) === null)

  if (pages.length) {
    const page = (await getPageBySlug(pages[0].slug))!
    ok(`getPageBySlug(${page.slug})`, page.id === pages[0].id)
    const blocks = await getPageBlocks(page.id)
    const sorted = blocks.every((b, i) => i === 0 || blocks[i - 1].position <= b.position)
    ok('getPageBlocks triés par position', sorted, `${blocks.length} bloc(s)`)
    const images = blocks.filter((b) => b.type === 'image')
    ok('chaque bloc image a son asset', images.every((b) => b.asset?.url), `${images.length} image(s)`)
  } else {
    console.log('… aucune page : lancer `npm run db:seed` pour tester les blocs')
  }

  console.log(failures ? `\n${failures} échec(s)` : '\nTout est OK')
  process.exit(failures ? 1 : 0)
}

main().catch((e) => {
  console.error('Erreur inattendue :', e)
  process.exit(1)
})
