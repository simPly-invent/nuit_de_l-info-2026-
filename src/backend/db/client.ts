import 'dotenv/config';

const url = process.env.SUPABASE_URL

console.log('URL chargée :', process.env.SUPABASE_URL)
console.log('Clé présente :', Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY))