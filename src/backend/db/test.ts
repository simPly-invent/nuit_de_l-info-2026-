import { supabase } from './client'
import { supabase as supabase2 } from './client'

async function main() {
  // Test 1 : l'export existe
  console.log('Test 1 - client défini :', supabase !== undefined)

  // Test 2 : singleton (deux imports = même objet)
  console.log('Test 2 - singleton :', supabase === supabase2)

  // Test 3 : connexion + clé valides (storage, pas besoin de table)
  const { data: buckets, error: storageError } = await supabase.storage.listBuckets()
  console.log('Test 3 - storage error :', storageError)
  console.log('Test 3 - buckets :', buckets?.map((b) => b.name))

  // Test 4 : accès à la base (remplace par une vraie table)
  const { data, error } = await supabase.from('nom_de_ta_table').select('*').limit(1)
  console.log('Test 4 - db error :', error)
  console.log('Test 4 - data :', data)
}

main().catch((e) => console.error('Erreur inattendue :', e))