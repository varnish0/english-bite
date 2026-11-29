import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { supabase } from '../../lib/supabase'
import { STATUS_STYLE, grade, loadAssignments, loadResults, studentHomework, type Assignment, type Result } from '../../lib/homework'
import { avatarColor, initials } from '../../lib/classStyle'
import { pillSummary, PillIcon } from '../../components/pillMeta'
import type { Pill, PillContent } from '../../lib/pills'
import { orderChips } from '../student/player/PillViews'
import { Buddy } from '../../components/Buddy'
import { PageTitle } from '../../components/Shells'
import { Splash } from '../../auth/guards'
import { Toast, useToast } from '../../components/Toast'
import { useClasses } from './useClasses'

type Student = { id: string; full_name: string }

export default function Progress() {
  const { classes } = useClasses()
  const [params, setParams] = useSearchParams()
  const classId = params.get('class') ?? classes?.[0]?.id ?? null
  const [students, setStudents] = useState<Student[] | null>(null)
  const [hw, setHw] = useState<{ as: Assignment[]; rs: Result[] } | null>(null)
  const [toast, setToast] = useToast()
  const studentIds = useMemo(() => (students ?? []).map((s) => s.id), [students])

  const load = useCallback(async () => {
    if (!classId) return
    setStudents(null)
    const [{ data }, as] = await Promise.all([
      supabase.from('class_members').select('profiles(id, full_name)').eq('class_id', classId),
      loadAssignments([classId]),
    ])
    const st = (data ?? []).map((r) => r.profiles as unknown as Student).sort((a, b) => a.full_name.localeCompare(b.full_name))
    setStudents(st)
    setHw({ as, rs: await loadResults(as.map((a) => a.id)) })
  }, [classId])

  useEffect(() => {
    load()
  }, [load])

  async function saveGrade(r: Result, value: string) {
    const v = value.trim() === '' ? null : Math.max(0, Math.min(100, Math.round(Number(value))))
    if (v !== null && Number.isNaN(v)) return
    if (v === r.grade_override || (v === r.score && r.grade_override === null)) return
    const override = v === r.score ? null : v
    const { error } = await supabase.from('lesson_results').update({ grade_override: override }).eq('id', r.id)
    if (error) return setToast("Couldn't save the grade")
    setHw((h) => h && { ...h, rs: h.rs.map((x) => (x.id === r.id ? { ...x, grade_override: override } : x)) })
    setToast('Grade saved')
  }

  if (!classes) return <Splash />
  if (!classes.length)
    return (
      <div className="max-w-[1240px] flex flex-col gap-5">
        <PageTitle title="Progress" />
        <div className="p-8 rounded-[24px] border-2 border-dashed border-line text-center text-muted">
          Create a class first. <Link to="/teacher">Go to classes</Link>
        </div>
      </div>
    )

  return (
    <div className="max-w-[1240px] flex flex-col gap-5">
      <PageTitle title="Progress">
        <div className="flex p-1 rounded-[14px] border-2 border-line bg-surface gap-0.5 overflow-x-auto max-w-full">
          {classes.map((c) => (
            <button
              key={c.id}
              onClick={() => setParams({ class: c.id })}
              aria-pressed={c.id === classId}
              className={`px-3.5 min-h-10 rounded-[10px] font-head font-extrabold text-sm whitespace-nowrap cursor-pointer ${c.id === classId ? 'bg-ink text-bg' : 'text-muted hover:bg-surface-2'}`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </PageTitle>

      {!students || !hw ? (
        <Splash />
      ) : hw.as.length === 0 ? (
        <div className="p-8 rounded-[24px] border-2 border-dashed border-line flex flex-col items-center gap-2 text-center text-muted">
          <Buddy kind="dog" mood="sleepy" size={90} />
          No homework in this class yet. Assign a lesson from the class page or the lesson library.
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px] items-start">
          <section className="rounded-[24px] border-2 border-line bg-surface overflow-hidden min-w-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="sticky left-0 bg-surface px-4.5 py-3 border-b-2 border-line font-head font-extrabold text-xs tracking-[.06em] uppercase text-muted">Student</th>
                    {hw.as.map((a) => (
                      <th key={a.id} className="px-2.5 py-3 border-b-2 border-line min-w-[130px] align-bottom">
                        <div className="font-head font-black text-[13px] leading-tight">{a.lesson?.title ?? 'Removed lesson'}</div>
                        <div className="text-xs text-muted font-semibold">
                          {new Date(a.due_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {a.mode === 'graded' ? 'graded' : 'completion'}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {students.length === 0 && (
                    <tr><td colSpan={hw.as.length + 1} className="p-6 text-center text-muted">No students in this class yet.</td></tr>
                  )}
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="sticky left-0 bg-surface px-4.5 py-2.5 border-b border-line">
                        <div className="flex items-center gap-2.5 whitespace-nowrap">
                          <span className="w-8 h-8 shrink-0 rounded-full text-white grid place-items-center font-head font-black text-xs" style={{ background: avatarColor(s.id) }}>
                            {initials(s.full_name)}
                          </span>
                          <b className="font-bold">{s.full_name || 'Unnamed'}</b>
                        </div>
                      </td>
                      {hw.as.map((a) => {
                        const { status, best } = studentHomework(a, hw.rs.filter((r) => r.student_id === s.id))
                        const st = STATUS_STYLE[status]
                        return (
                          <td key={a.id} className="px-2.5 py-2.5 border-b border-line">
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full font-head font-black text-[11px] whitespace-nowrap" style={{ background: st.bg, color: st.fg }}>
                                {st.label}
                              </span>
                              {a.mode === 'graded' && best && (
                                <input
                                  key={best.id + String(best.grade_override)}
                                  aria-label={`Grade for ${s.full_name}`}
                                  inputMode="numeric"
                                  defaultValue={grade(best)}
                                  title={best.grade_override !== null ? `Auto score was ${best.score}` : 'Auto score — type to change'}
                                  onBlur={(e) => saveGrade(best, e.target.value)}
                                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                                  className={`w-12 h-8 rounded-lg border-2 text-center font-head font-black outline-none focus:border-indigo ${best.grade_override !== null ? 'border-warn bg-warn-soft' : 'border-line bg-bg'}`}
                                />
                              )}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4.5 py-3 text-xs text-muted border-t-2 border-line">
              Graded homework shows the best score. Click a number to change it; a yellow box means you adjusted it.
            </div>
          </section>

          <Mistakes key={classId} assignments={hw.as} studentIds={studentIds} />
        </div>
      )}
      <Toast text={toast} />
    </div>
  )
}

// ───────────────────────── most common mistakes

type Attempt = { pill_id: string; correct: boolean; answer: unknown }

function answerText(p: Pill, a: unknown): string | null {
  if (a === null || a === undefined) return null
  switch (p.type) {
    case 'mc':
      return (p.content as PillContent['mc']).options[a as number] ?? null
    case 'gap':
    case 'listen':
      return String(a).trim() || null
    case 'order':
      return Array.isArray(a) ? (a as number[]).map((i) => orderChips(p as Pill<'order'>)[i]).join(' ') : null
    case 'speak':
      return (a as { heard?: string }).heard ?? null
    default:
      return null
  }
}

function rightText(p: Pill): string {
  const c = p.content as Record<string, unknown>
  switch (p.type) {
    case 'mc':
      return (c.options as string[])[c.answer as number]
    case 'gap':
    case 'order':
      return String(c.answer)
    case 'listen':
      return String(c.text)
    case 'speak':
      return String(c.sentence)
    default:
      return ''
  }
}

function Mistakes({ assignments, studentIds }: { assignments: Assignment[]; studentIds: string[] }) {
  const lessons = useMemo(() => {
    const seen = new Map<string, string>()
    for (const a of [...assignments].reverse()) if (a.lesson && !seen.has(a.lesson_id)) seen.set(a.lesson_id, a.lesson.title)
    return [...seen.entries()]
  }, [assignments])
  const [lessonId, setLessonId] = useState(lessons[0]?.[0] ?? '')
  const [data, setData] = useState<{ pills: Pill[]; attempts: Attempt[] } | null>(null)

  useEffect(() => {
    if (!lessonId || !studentIds.length) return setData({ pills: [], attempts: [] })
    setData(null)
    ;(async () => {
      const { data: pills } = await supabase.from('pills').select('id, position, type, content').eq('lesson_id', lessonId).order('position')
      const ids = (pills ?? []).map((p) => p.id)
      const { data: attempts } = ids.length
        ? await supabase.from('pill_attempts').select('pill_id, correct, answer').in('pill_id', ids).in('student_id', studentIds)
        : { data: [] }
      setData({ pills: (pills ?? []) as Pill[], attempts: (attempts ?? []) as Attempt[] })
    })()
  }, [lessonId, studentIds])

  const rows = useMemo(() => {
    if (!data) return []
    return data.pills
      .map((p) => {
        const mine = data.attempts.filter((a) => a.pill_id === p.id)
        const wrong = mine.filter((a) => !a.correct)
        const counts = new Map<string, number>()
        for (const w of wrong) {
          const t = answerText(p, w.answer)
          if (t) counts.set(t.toLowerCase(), (counts.get(t.toLowerCase()) ?? 0) + 1)
        }
        const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
        return { p, total: mine.length, wrong: wrong.length, pct: mine.length ? Math.round((wrong.length / mine.length) * 100) : 0, top }
      })
      .filter((r) => r.wrong > 0)
      .sort((a, b) => b.pct - a.pct || b.wrong - a.wrong)
      .slice(0, 6)
  }, [data])

  return (
    <section className="p-5 rounded-[24px] border-2 border-line bg-surface flex flex-col gap-3 min-w-0">
      <h2 className="m-0 font-head font-black text-[19px]">Most common mistakes</h2>
      <select
        aria-label="Lesson"
        value={lessonId}
        onChange={(e) => setLessonId(e.target.value)}
        className="min-h-11 px-3 rounded-[12px] border-2 border-line bg-surface font-bold outline-none focus:border-indigo"
      >
        {lessons.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
      </select>
      {!data ? (
        <div className="py-6 grid place-items-center"><Buddy size={56} /></div>
      ) : rows.length === 0 ? (
        <div className="py-6 flex flex-col items-center gap-2 text-center text-muted text-sm">
          <Buddy kind="cat" mood={data.attempts.length ? 'cheer' : 'sleepy'} size={70} />
          {data.attempts.length ? 'No mistakes so far — nice!' : 'Nobody has done this lesson yet.'}
        </div>
      ) : (
        rows.map((r) => (
          <div key={r.p.id} className="p-3 rounded-2xl border-2 border-line flex flex-col gap-1.5">
            <div className="flex items-start gap-2.5">
              <PillIcon type={r.p.type} size={30} />
              <b className="flex-1 min-w-0 text-sm leading-snug">{pillSummary(r.p.type, r.p.content)}</b>
              <span className="font-head font-black text-err-ink text-sm whitespace-nowrap">{r.pct}% wrong</span>
            </div>
            {r.top && (
              <div className="text-[13px] text-muted">
                Often wrote <span className="text-err-ink font-bold line-through decoration-1">{r.top}</span> → <span className="text-ok-ink font-bold">{rightText(r.p)}</span>
              </div>
            )}
            <div className="h-1.5 rounded bg-surface-2 overflow-hidden">
              <motion.div className="h-full bg-err rounded" initial={{ width: 0 }} animate={{ width: `${r.pct}%` }} />
            </div>
            <div className="text-xs text-muted">{r.wrong} of {r.total} answers wrong</div>
          </div>
        ))
      )}
    </section>
  )
}
