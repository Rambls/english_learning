import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** null when the app is built without Supabase settings: everything then stays on the device. */
export const supabase: SupabaseClient | null =
  // PKCE: Google returns to "?code=…", so the URL hash stays free for the router
  url && key ? createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true } }) : null

export const cloudEnabled = supabase !== null

export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}
