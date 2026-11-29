import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export type Role = 'admin' | 'teacher' | 'student'

export type Profile = {
  id: string
  full_name: string
  role: Role
  buddy: 'dog' | 'wolf' | 'cat' | 'fox'
  xp: number
  streak: number
  last_active: string | null
  blocked: boolean
}

/** Friendly text for Supabase auth errors. */
export function authErrorText(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'Wrong email or password.'
  if (m.includes('email not confirmed')) return 'Your account is waiting for approval. Ask your teacher.'
  if (m.includes('already registered')) return 'That email already has an account. Try logging in.'
  if (m.includes('rate limit')) return 'Too many tries. Wait a minute and try again.'
  if (m.includes('password')) return 'Password must be at least 8 characters.'
  return message
}
