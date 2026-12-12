/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. Without it the app works fully offline and hides account features. */
  readonly VITE_SUPABASE_URL?: string
  /** Public "anon" (publishable) key. Safe in the browser: access is limited by the database rules. */
  readonly VITE_SUPABASE_ANON_KEY?: string
}
