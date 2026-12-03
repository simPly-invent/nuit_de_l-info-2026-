import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';


const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const url = process.env.SUPABASE_URL
if (!url || !key) {
	throw new Error('...');
};

export const supabase = createClient<Database>(
  url,
  key
)
