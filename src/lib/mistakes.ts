import { supabase } from './supabase'
import type { Pill } from './pills'

/** Pills whose most recent answer by this student was wrong (newest first, max 10). */
export async function loadMistakes(limit = 10): Promise<Pill[]> {
  const { data } = await supabase.from('pill_attempts').select('pill_id, correct, created_at').order('created_at', { ascending: false }).limit(500)
  const latest = new Map<string, boolean>()
  for (const a of data ?? []) if (!latest.has(a.pill_id)) latest.set(a.pill_id, a.correct)
  const wrong = [...latest.entries()].filter(([, ok]) => !ok).map(([id]) => id)
  if (!wrong.length) return []
  // RLS only returns pills of lessons the student can still see
  const { data: pills } = await supabase.from('pills').select('id, position, type, content').in('id', wrong.slice(0, 40))
  const byId = new Map((pills ?? []).map((p) => [p.id, p as Pill]))
  return wrong.map((id) => byId.get(id)).filter((p): p is Pill => !!p).slice(0, limit)
}
