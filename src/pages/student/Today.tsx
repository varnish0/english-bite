import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowCounterClockwise, CalendarCheck, CheckCircle, Clock, Fire, Lightning, Play, WarningCircle } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { Buddy } from '../../components/Buddy'
import { Splash } from '../../auth/guards'
import { useStudentLessons } from './useLessons'
import { loadMistakes } from '../../lib/mistakes'
import { LessonCard, LevelTag } from './LessonCard'
import { STATUS_STYLE, dueLabel, loadAssignments, loadResults, studentHomework, type Assignment, type HwStatus, type Result } from '../../lib/homework'

type Hw = { a: Assignment; status: HwStatus; grade: number | null }
const ORDER: Record<HwStatus, number> = { missing: 0, todo: 1, late: 2, done: 3 }
const ICON = { todo: Clock, missing: WarningCircle, done: CheckCircle, late: CheckCircle }

export default function Today() {
  const { profile } = useAuth()
  const lessons = useStudentLessons()
  const [classes, setClasses] = useState<{ id: string; name: string }[] | null>(null)
  const [hw, setHw] = useState<Hw[] | null>(null)
  const [mistakes, setMistakes] = useState(0)

  useEffect(() => {
    loadMistakes().then((m) => setMistakes(m.length))
  }, [])

  useEffect(() => {
    ;(async () => {
      const as = (await loadAssignments()).filter((a) => a.lesson) // skip unpublished lessons
      const rs: Result[] = await loadResults(as.map((a) => a.id))
      const list = as.map((a) => ({ a, ...studentHomework(a, rs) }))
      list.sort((x, y) => ORDER[x.status] - ORDER[y.status] || x.a.due_at.localeCompare(y.a.due_at))
      setHw(list)
    })()
  }, [])

  useEffect(() => {
    supabase
      .from('class_members')
      .select('classes(id, name)')
      .then(({ data }) => setClasses((data ?? []).flatMap((r) => (r.classes ? [r.classes as unknown as { id: string; name: string }] : []))))
  }, [])

  if (classes === null || lessons === null || hw === null) return <Splash />
  if (classes.length === 0) return <Navigate to="/join" replace />

  const p = profile!
  const first = p.full_name.split(' ')[0] || 'there'
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' })
  const doneToday = p.last_active === today
  const nextHw = hw.find((h) => h.status === 'missing' || h.status === 'todo')
  const nextLesson = nextHw ? null : lessons.find((l) => l.best === null) ?? null
  const next = nextHw
    ? { href: `/lesson/${nextHw.a.lesson_id}?hw=${nextHw.a.id}`, title: nextHw.a.lesson!.title, level: nextHw.a.lesson!.level, eyebrow: `Homework · ${dueLabel(nextHw.a.due_at).toLowerCase()}`, pills: lessons.find((l) => l.id === nextHw.a.lesson_id)?.pills }
    : nextLesson
      ? { href: `/lesson/${nextLesson.id}`, title: nextLesson.title, level: nextLesson.level, eyebrow: doneToday ? 'Keep going' : "Today's pill", pills: nextLesson.pills }
      : null
  const todo = hw.filter((h) => h.status === 'todo' || h.status === 'missing').length

  return (
    <div className="px-4 sm:px-5 pt-8 sm:pt-11 pb-10">
      <div className="max-w-[1040px] mx-auto flex flex-col gap-5">
        <div className="flex items-center gap-2">
          <h1 className="m-0 font-head font-black text-[26px]">Hi, {first}!</h1>
          <div className="ml-auto flex gap-2">
            <span className="flex items-center gap-1 px-3 py-2 rounded-full bg-warn-soft text-warn-ink font-head font-black" title="Day streak">
              <Fire weight="fill" size={20} className={doneToday ? 'text-warn' : 'text-muted'} /> {p.streak}
            </span>
            <span className="flex items-center gap-1 px-3 py-2 rounded-full bg-indigo-soft text-indigo-ink font-head font-black" title="Total XP">
              <Lightning weight="fill" size={20} /> {p.xp}
            </span>
          </div>
        </div>

        {next ? (
          <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <Link
              to={next.href}
              className="p-5 sm:p-6 rounded-[28px] bg-primary text-white shadow-[0_6px_0_var(--primary-dk)] flex items-center gap-4 no-underline hover:no-underline active:translate-y-1.5 active:shadow-none transition-transform"
            >
              <Buddy kind={p.buddy} mood={doneToday ? 'cheer' : 'happy'} size={84} />
              <div className="min-w-0 flex-1">
                <div className="font-head font-extrabold text-sm uppercase tracking-[.08em] opacity-85">{next.eyebrow}</div>
                <div className="font-head font-black text-[22px] leading-tight">{next.title}</div>
                <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold">
                  <LevelTag level={next.level} /> {next.pills ? `${next.pills} pills · ~${Math.max(1, Math.round(next.pills * 0.75))} min` : ''}
                </div>
              </div>
              <span className="w-14 h-14 shrink-0 rounded-full bg-white text-primary grid place-items-center">
                <Play weight="fill" size={26} />
              </span>
            </Link>
          </motion.div>
        ) : (
          <div className="p-5 rounded-[24px] bg-surface border-2 border-line flex items-center gap-4">
            <Buddy kind={p.buddy} mood={lessons.length ? 'cheer' : 'sleepy'} size={84} followPointer />
            <div>
              <div className="font-head font-black text-xl">{lessons.length ? 'All caught up!' : 'Nothing to do yet'}</div>
              <p className="m-0 text-muted">
                {lessons.length ? 'You finished every lesson. Replay one to beat your score.' : `You're in ${classes.map((c) => c.name).join(', ')}. Your teacher's pills will show up here.`}
              </p>
            </div>
          </div>
        )}

        {mistakes > 0 && (
          <Link
            to="/review"
            className="min-h-14 px-4 rounded-2xl border-2 border-line bg-surface shadow-[0_4px_0_var(--line)] flex items-center gap-3 font-head font-black text-indigo-ink no-underline hover:no-underline active:translate-y-1 active:shadow-none transition-transform"
          >
            <ArrowCounterClockwise weight="bold" size={22} /> Review my mistakes
            <span className="ml-auto min-w-7 h-7 px-2 rounded-full bg-err text-white grid place-items-center text-sm">{mistakes}</span>
          </Link>
        )}

        {hw.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-baseline">
              <h2 className="m-0 font-head font-black text-lg">Homework</h2>
              <span className="ml-auto text-sm text-muted font-semibold">{todo ? `${todo} to do` : 'All done 🎉'}</span>
            </div>
            {hw.map(({ a, status, grade }) => {
              const st = STATUS_STYLE[status]
              const Ico = ICON[status]
              const finished = status === 'done' || status === 'late'
              return (
                <Link
                  key={a.id}
                  to={`/lesson/${a.lesson_id}?hw=${a.id}`}
                  className="p-3.5 rounded-[20px] border-2 border-line bg-surface flex items-center gap-3 no-underline hover:no-underline text-ink hover:bg-surface-2"
                >
                  <span className="w-11 h-11 shrink-0 rounded-2xl grid place-items-center" style={{ background: st.bg, color: st.fg }}>
                    <Ico weight="fill" size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-head font-black leading-tight truncate">{a.lesson!.title}</div>
                    <div className="text-[13px] text-muted font-semibold flex items-center gap-1">
                      <CalendarCheck weight="bold" /> {finished && a.mode === 'graded' && grade !== null ? `Done · ${grade}/100` : dueLabel(a.due_at)}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full font-head font-black text-xs whitespace-nowrap" style={{ background: st.bg, color: st.fg }}>
                    {st.label}
                  </span>
                </Link>
              )
            })}
          </section>
        )}

        {lessons.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="m-0 font-head font-black text-lg">Lessons</h2>
            {lessons.slice(0, 4).map((l) => (
              <LessonCard key={l.id} lesson={l} />
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
