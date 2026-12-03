// test-image.ts — test manuel de imageProcessor : npx tsx src/backend/storage/test-image.ts
import sharp from 'sharp'
import { processImage, processAndUpload, MAIN_MAX_WIDTH, THUMB_MAX_WIDTH } from './imageProcessor'
import { assetExists, deleteAssets, InvalidFileError } from './bucket'

async function rejects(name: string, input: Buffer) {
  try {
    await processImage(input)
    console.log(`${name} : false (accepté)`)
  } catch (e) {
    console.log(`${name} :`, e instanceof InvalidFileError, `(${(e as Error).message})`)
  }
}

async function main() {
  // Grande image JPEG avec une couleur aléatoire (unique à chaque lancement)
  const jpg = await sharp({
    create: { width: 3000, height: 2000, channels: 3, background: { r: 0, g: Math.random() * 255, b: 100 } },
  }).jpeg().toBuffer()

  const r = await processImage(jpg)
  console.log('Test 1 - format détecté jpeg :', r.originalFormat === 'jpeg')
  console.log('Test 2 - principale redimensionnée :', r.main.width === MAIN_MAX_WIDTH && r.main.height === 1067, r.main.contentType)
  console.log('Test 3 - miniature :', r.thumb.width === THUMB_MAX_WIDTH, `${r.thumb.width}x${r.thumb.height}`)
  console.log('Test 4 - plus léger :', r.main.buffer.length < jpg.length, `${jpg.length} → ${r.main.buffer.length} octets`)

  // Petite image : pas agrandie
  const small = await sharp({ create: { width: 100, height: 50, channels: 3, background: '#fff' } }).png().toBuffer()
  const s = await processImage(small)
  console.log('Test 5 - pas agrandie :', s.main.width === 100 && s.thumb.width === 100)

  // SVG propre : gardé en SVG, miniature en webp
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="red"/></svg>')
  const v = await processImage(svg)
  console.log('Test 6 - SVG gardé :', v.main.contentType === 'image/svg+xml' && v.thumb.contentType === 'image/webp')

  await rejects('Test 7 - SVG avec script refusé', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>'))
  await rejects('Test 8 - SVG avec onload refusé', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" onload="alert(1)"></svg>'))
  await rejects('Test 9 - texte refusé', Buffer.from('ceci nest pas une image'))
  await rejects('Test 10 - gif refusé', await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).gif().toBuffer())

  // Upload réel
  const up = await processAndUpload(jpg)
  const ok = (await fetch(up.url)).status === 200 && (await fetch(up.thumbUrl)).status === 200
  console.log('Test 11 - upload principale + miniature :', ok, up.path, up.thumbPath)
  const again = await processAndUpload(jpg)
  console.log('Test 12 - doublon détecté :', again.alreadyExisted && again.path === up.path)

  await deleteAssets([up.path, up.thumbPath])
  console.log('Test 13 - nettoyé :', !(await assetExists(up.path)) && !(await assetExists(up.thumbPath)))
}

main().catch((e) => console.error('Erreur inattendue :', e))
