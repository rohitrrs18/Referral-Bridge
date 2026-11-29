import { createClient } from '@supabase/supabase-js'

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://uixqjpehziawnaowqdjf.supabase.co'
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Ws2FYssnQ86rCrUtWd0CtQ_a54bhdNo'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
