import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const configured = Boolean(url && key)
export const supabase = createClient(url || 'http://localhost', key || 'missing-key')

// Logins use a username. Supabase email login is free, so the username is
// mapped to an internal email. Usernames are unique because emails are unique.
export const cleanUsername = (u) => u.trim().toLowerCase()
export const validUsername = (u) => /^[a-z0-9_]{3,20}$/.test(cleanUsername(u))
export const toEmail = (u) => `${cleanUsername(u)}@milavo.app`

// A second client that never stores a session. The owner uses it to create a
// worker's login without being logged out themselves.
export const tempClient = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'milavo-temp' },
  })

export const localDate = (d = new Date()) => d.toLocaleDateString('en-CA') // YYYY-MM-DD, local time
export const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return localDate(d)
}
