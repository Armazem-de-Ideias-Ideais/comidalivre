import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// Only the public anon key is ever used in the browser. Row level security and the
// database functions decide what each person can read and write.
export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true } }) : null

export const backendConfigured = supabase !== null

export function photoUrl(path: string): string {
  if (!url) return ''
  return `${url}/storage/v1/object/public/photos/${path.split('/').map(encodeURIComponent).join('/')}`
}
