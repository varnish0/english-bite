import { useEffect, useState } from 'react'
import { CheckSquare, Medal } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { endOfDay } from '../../lib/homework'
import { Buddy } from '../../components/Buddy'
import { Button } from '../../components/ui'
import { Modal } from './Dashboard'

type Opt = { id: string; label: string }

const selectCls = 'min-h-12 px-3 rounded-[14px] border-2 border-line bg-surface font-bold outline-none focus:border-indigo w-full'

/** Default due date: 7 days from today, as yyyy-mm-dd. */
function inAWeek() {
  const d = new Date(Date.now() + 7 * 86400000)
  return d.toLocaleDateString('en-CA')
}

export default function AssignModal({
  classId,
  lessonId,
  onClose,
  onAssigned,
}: {
  classId?: string
  lessonId?: string
  onClose: () => void
  onAssigned: (msg: string) => void
}) {
  const [classes, setClasses] = useState<Opt[] | null>(null)
  const [lessons, setLessons] = useState<Opt[] | null>(null)
  const [cls, setCls] = useState(classId ?? '')
  const [lesson, setLesson] = useState(lessonId ?? '')
  const [due, setDue] = useState(inAWeek())
  const [mode, setMode] = useState<'completion' | 'graded'>('completion')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('classes').select('id, name').order('created_at'),
      supabase.from('lessons').select('id, title, level').eq('status', 'published').order('updated_at', { ascending: false }),
    ]).then(([c, l]) => {
      const cs = (c.data ?? []).map((x) => ({ id: x.id, label: x.name }))
      const ls = (l.data ?? []).map((x) => ({ id: x.id, label: `${x.title} · ${x.level}` }))
      setClasses(cs)
      setLessons(ls)
      setCls((v) => v || cs[0]?.id || '')
      setLesson((v) => v || ls[0]?.id || '')
    })
  }, [])

  async function assign() {
    setError(null)
    if (!cls || !lesson) return setError('Pick a class and a lesson.')
    if (!due) return setError('Pick a due date.')
    if (new Date(endOfDay(due)).getTime() < Date.now()) return setError('The due date is in the past.')
    setBusy(true)
    const { error } = await supabase.from('assignments').insert({ class_id: cls, lesson_id: lesson, due_at: endOfDay(due), mode })
    setBusy(false)
    if (error) return setError(error.message)
    onAssigned(`Assigned to ${classes!.find((c) => c.id === cls)!.label}`)
  }

  const loading = !classes || !lessons
  const empty = !loading && (!classes.length || !lessons.length)

  return (
    <Modal title="Assign homework" onClose={onClose}>
      {loading ? (
        <div className="py-6 grid place-items-center"><Buddy size={64} /></div>
      ) : empty ? (
        <div className="flex flex-col items-center gap-2 text-center text-muted py-2">
          <Buddy mood="worried" size={72} />
          {!classes.length ? 'Create a class first.' : 'Publish a lesson first — only published lessons can be assigned.'}
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            assign()
          }}
        >
          <label className="flex flex-col gap-1.5 font-head font-extrabold text-sm">
            Class
            <select className={selectCls} value={cls} onChange={(e) => setCls(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 font-head font-extrabold text-sm">
            Lesson
            <select className={selectCls} value={lesson} onChange={(e) => setLesson(e.target.value)}>
              {lessons.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 font-head font-extrabold text-sm">
            Due date
            <input type="date" className={selectCls} value={due} min={new Date().toLocaleDateString('en-CA')} onChange={(e) => setDue(e.target.value)} />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="font-head font-extrabold text-sm">Mode</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mode">
              {(
                [
                  ['completion', 'Completion only', CheckSquare],
                  ['graded', 'Graded', Medal],
                ] as const
              ).map(([m, label, Ico]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`min-h-12 rounded-[14px] border-2 font-head font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${mode === m ? 'border-indigo bg-indigo-soft text-indigo-ink' : 'border-line text-muted'}`}
                >
                  <Ico weight="bold" size={18} /> {label}
                </button>
              ))}
            </div>
            <div className="text-[13px] text-muted">
              {mode === 'graded' ? 'Students get a 0–100 score you can adjust in Progress.' : 'Done is done — you just see who finished it.'}
            </div>
          </div>
          {error && <div role="alert" className="text-err-ink font-semibold text-sm">{error}</div>}
          <div className="flex gap-2.5 justify-end">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy} className="!min-h-12 !text-[15px]">Assign</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
