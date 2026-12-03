import * as clientModule from './client'
console.log(clientModule)

import { supabase } from './client'

async function main() {
  const { data, error } = await supabase.storage.listBuckets()
  console.log('data :', data)
  console.log('error :', error)
}

main()