// test.ts — test manuel du bucket : npx tsx src/backend/storage/test.ts
import sharp from 'sharp'
import { uploadAsset, assetExists, listAssets, downloadAsset, deleteAssets, InvalidFileError } from './bucket'

async function main() {
  // Image unique à chaque lancement (couleur aléatoire) pour tester un vrai upload
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: { r: Math.random() * 255, g: 0, b: 0 } },
  }).png().toBuffer()

  const a = await uploadAsset(png, 'image/png', { folder: 'tests' })
  console.log('Test 1 - upload :', a.path, a.alreadyExisted === false)

  const b = await uploadAsset(png, 'image/png', { folder: 'tests' })
  console.log('Test 2 - doublon détecté :', b.alreadyExisted === true && b.path === a.path)

  const res = await fetch(a.url)
  console.log('Test 3 - URL publique accessible :', res.status === 200, a.url)

  console.log('Test 4 - exists :', await assetExists(a.path), (await assetExists('tests/nope.png')) === false)

  const list = await listAssets('tests')
  console.log('Test 5 - list contient le fichier :', list.some((f) => f.path === a.path))

  const dl = await downloadAsset(a.path)
  console.log('Test 6 - download identique :', dl?.equals(png) === true)

  try {
    await uploadAsset(Buffer.from('hello'), 'text/plain')
    console.log('Test 7 - format refusé : false')
  } catch (e) {
    console.log('Test 7 - format refusé :', e instanceof InvalidFileError)
  }

  await deleteAssets([a.path])
  console.log('Test 8 - supprimé :', (await assetExists(a.path)) === false)
}

main().catch((e) => console.error('Erreur inattendue :', e))
