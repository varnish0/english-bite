import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export type StudentLesson = {
  id: string
  title: string
  level: string
  topic: string
  pills: number
  best: number | null // best score, null = never finished
}

/** Published lessons this student can open, with their best score. */
export function useStudentLessons() {
  const [lessons, setLessons] = useState<StudentLesson[] | null>(null)
  useEffect(() => {
    Promise.all([
      supabase.from('lessons').select('id, title, level, topic, created_at, pills(count)').eq('status', 'published').order('created_at', { ascending: false }),
      supabase.from('lesson_results').select('lesson_id, score'),
    ]).then(([l, r]) => {
      const best = new Map<string, number>()
      for (const x of r.data ?? []) best.set(x.lesson_id, Math.max(best.get(x.lesson_id) ?? 0, x.score))
      setLessons(
        (l.data ?? []).map((x) => ({
          id: x.id,
          title: x.title,
          level: x.level,
          topic: x.topic,
          pills: (x.pills as unknown as { count: number }[])[0]?.count ?? 0,
          best: best.get(x.id) ?? null,
        })),
      )
    })
  }, [])
  return lessons
}

export const LEVEL_COLORS: Record<string, [string, string]> = {
  A1: ['var(--teal-soft)', 'var(--teal-ink)'],
  A2: ['var(--teal-soft)', 'var(--teal-ink)'],
  B1: ['var(--indigo-soft)', 'var(--indigo-ink)'],
  B2: ['var(--indigo-soft)', 'var(--indigo-ink)'],
  C1: ['var(--primary-soft)', 'var(--primary-ink)'],
  C2: ['var(--primary-soft)', 'var(--primary-ink)'],
}
