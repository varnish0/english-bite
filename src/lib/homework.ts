import { supabase } from './supabase'

export type Assignment = {
  id: string
  class_id: string
  lesson_id: string
  due_at: string
  mode: 'completion' | 'graded'
  lesson: { title: string; level: string } | null
}

export type Result = {
  id: string
  student_id: string
  assignment_id: string | null
  lesson_id: string
  score: number
  grade_override: number | null
  completed_at: string
}

export type HwStatus = 'todo' | 'done' | 'late' | 'missing'

/** What the student did for one homework: best attempt + status. */
export function studentHomework(a: Assignment, results: Result[]) {
  const mine = results.filter((r) => r.assignment_id === a.id)
  const best = mine.reduce<Result | null>((b, r) => (!b || grade(r) > grade(b) ? r : b), null)
  const due = new Date(a.due_at).getTime()
  let status: HwStatus
  if (best) status = mine.some((r) => new Date(r.completed_at).getTime() <= due) ? 'done' : 'late'
  else status = Date.now() > due ? 'missing' : 'todo'
  return { status, best, grade: best ? grade(best) : null }
}

export const grade = (r: Result) => r.grade_override ?? r.score

export const STATUS_STYLE: Record<HwStatus, { label: string; bg: string; fg: string }> = {
  todo: { label: 'To do', bg: 'var(--indigo-soft)', fg: 'var(--indigo-ink)' },
  done: { label: 'Done', bg: 'var(--ok-soft)', fg: 'var(--ok-ink)' },
  late: { label: 'Done late', bg: 'var(--warn-soft)', fg: 'var(--warn-ink)' },
  missing: { label: 'Late', bg: 'var(--err-soft)', fg: 'var(--err-ink)' },
}

/** "Due Fri 27 Nov" / "Was due Mon 23 Nov" */
export function dueLabel(dueAt: string) {
  const d = new Date(dueAt)
  const txt = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  return (Date.now() > d.getTime() ? 'Was due ' : 'Due ') + txt
}

/** A date input value (yyyy-mm-dd) → end of that day in the user's time zone. */
export function endOfDay(date: string) {
  return new Date(`${date}T23:59:00`).toISOString()
}

export async function loadAssignments(classIds?: string[]) {
  let q = supabase.from('assignments').select('id, class_id, lesson_id, due_at, mode, lessons(title, level)').order('due_at')
  if (classIds) q = q.in('class_id', classIds)
  const { data } = await q
  return (data ?? []).map((a) => ({ ...a, lesson: a.lessons as unknown as Assignment['lesson'] }) as Assignment)
}

export async function loadResults(assignmentIds: string[]) {
  if (!assignmentIds.length) return [] as Result[]
  const { data } = await supabase
    .from('lesson_results')
    .select('id, student_id, assignment_id, lesson_id, score, grade_override, completed_at')
    .in('assignment_id', assignmentIds)
  return (data ?? []) as Result[]
}
