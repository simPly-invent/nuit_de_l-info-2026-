// ------------------------------------------------------------------
// supabase.js : crée le "client" Supabase, l'objet qui sert à lire la base.
// Il n'est utilisé que dans api.js.
// ------------------------------------------------------------------
import { createClient } from '@supabase/supabase-js'

// Les deux valeurs viennent du fichier .env (voir .env.example)
const url = import.meta.env.VITE_SUPABASE_URL
// Clé "publishable" (publique) : elle peut être dans le front, car la base est
// protégée par les règles RLS (lecture seule). JAMAIS la clé secrète / service_role ici !
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// createClient plante si l'adresse est vide. On ne crée donc le client que si
// le .env est rempli ; sinon supabase vaut null (pratique en mode USE_MOCK = true).
export const supabase = url && key ? createClient(url, key) : null
