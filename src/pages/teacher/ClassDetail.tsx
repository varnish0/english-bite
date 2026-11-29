import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowsClockwise, ChartBar, Check, Copy, Fire, Lightning, PencilSimple, Plus, Trash, UserMinus } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { Buddy } from '../../components/Buddy'
import { Button, TextField } from '../../components/ui'
import { avatarColor, classStyle, initials, relativeDay } from '../../lib/classStyle'
import { Splash } from '../../auth/guards'
import { Modal } from './Dashboard'
import { useClasses } from './useClasses'
import AssignModal from './AssignModal'
import { dueLabel, loadAssignments, loadResults, studentHomework, type Assignment, type Result } from '../../lib/homework'

type Student = { id: string; full_name: string; xp: number; streak: number; last_active: string | null; joined_at: string }

export default function ClassDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { classes, reload } = useClasses()
  const [students, setStudents] = useState<Student[] | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState<null | 'regen' | 'delete' | 'rename' | 'assign' | { remove: Student } | { unassign: Assignment }>(null)
  const [hw, setHw] = useState<{ as: Assignment[]; rs: Result[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [newName, setNewName] = useState('')
  const [toast, setToast] = useState<string | null>(null)

  const loadStudents = useCallback(async () => {
    const { data } = await supabase
      .from('class_members')
      .select('joined_at, profiles(id, full_name, xp, streak, last_active)')
      .eq('class_id', id!)
    const rows = (data ?? []).map((r) => ({ ...(r.profiles as unknown as Omit<Student, 'joined_at'>), joined_at: r.joined_at }))
    rows.sort((a, b) => b.xp - a.xp || a.full_name.localeCompare(b.full_name))
    setStudents(rows)
  }, [id])

  const loadHw = useCallback(async () => {
    const as = await loadAssignments([id!])
    setHw({ as, rs: await loadResults(as.map((a) => a.id)) })
  }, [id])

  useEffect(() => {
    loadStudents()
    loadHw()
  }, [loadStudents, loadHw])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  if (!classes || !students || !hw) return <Splash />
  const index = classes.findIndex((c) => c.id === id)
  if (index < 0) return <Navigate to="/teacher" replace />
  const cls = classes[index]
  const st = classStyle(index)

  async function copy() {
    try {
      await navigator.clipboard.writeText(cls.invite_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setToast('Copy failed — select the code and copy it by hand')
    }
  }

  async function run(fn: () => Promise<{ error: { message: string } | null }>, done: string) {
    setBusy(true)
    const { error } = await fn()
    setBusy(false)
    setConfirm(null)
    setToast(error ? error.message : done)
  }

  return (
    <div className="max-w-[1240px] flex flex-col gap-6">
      <Link to="/teacher" className="self-start text-muted font-head font-extrabold text-sm flex gap-1.5 items-center">
        <ArrowLeft weight="bold" /> All classes
      </Link>

      <div className="flex flex-wrap gap-5 items-stretch">
        <div className="flex-[1_1_320px] flex items-center gap-4 min-w-0">
          <div className="w-[84px] h-[84px] shrink-0 rounded-[24px] grid place-items-center" style={{ background: st.color }}>
            <Buddy kind={st.buddy} size={70} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="m-0 font-head font-black text-[30px] sm:text-[34px] truncate">{cls.name}</h1>
              <button
                onClick={() => {
                  setNewName(cls.name)
                  setConfirm('rename')
                }}
                aria-label="Rename class"
                className="w-9 h-9 shrink-0 grid place-items-center rounded-xl text-muted hover:bg-surface cursor-pointer"
              >
                <PencilSimple weight="bold" />
              </button>
            </div>
            <div className="text-muted font-semibold">
              {students.length} {students.length === 1 ? 'student' : 'students'}
            </div>
          </div>
        </div>

        <div className="flex-[1_1_380px] max-w-[460px] px-4.5 py-4 rounded-[22px] border-2 border-dashed border-indigo bg-indigo-soft flex items-center gap-3.5 flex-wrap">
          <div className="flex-1">
            <div className="font-head font-extrabold text-xs tracking-[.08em] uppercase text-indigo-ink">Invitation code</div>
            <AnimatePresence mode="wait">
              <motion.div
                key={cls.invite_code}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="font-head font-black text-[28px] sm:text-[34px] tracking-[.1em] text-indigo-ink select-all whitespace-nowrap"
              >
                {cls.invite_code}
              </motion.div>
            </AnimatePresence>
          </div>
          <button
            onClick={copy}
            className="min-h-11 px-3.5 rounded-xl bg-indigo text-white shadow-[0_4px_0_var(--indigo-dk)] font-head font-black text-sm flex gap-1.5 items-center cursor-pointer active:translate-y-1 active:shadow-none"
          >
            {copied ? <Check weight="bold" /> : <Copy weight="bold" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <button
            onClick={() => setConfirm('regen')}
            title="Make a new code"
            aria-label="Make a new code"
            className="w-11 h-11 rounded-xl border-2 border-indigo text-indigo-ink grid place-items-center cursor-pointer"
          >
            <ArrowsClockwise weight="bold" size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] gap-5 items-start">
        <section className="rounded-[24px] border-2 border-line bg-surface overflow-hidden">
          <div className="px-4.5 py-4 flex items-center">
            <h2 className="m-0 font-head font-black text-[19px]">Students</h2>
            <span className="ml-auto text-[13px] text-muted font-semibold">Sorted by XP</span>
          </div>
          {students.length === 0 ? (
            <div className="px-5 pb-6 pt-2 flex flex-col items-center text-center gap-2 text-muted">
              <Buddy kind={st.buddy} mood="sleepy" size={80} />
              <p className="m-0">
                Nobody here yet. Share the code <b className="text-ink">{cls.invite_code}</b> and students appear as they join.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left text-muted font-head font-extrabold text-xs tracking-[.06em] uppercase">
                    <th className="px-4.5 py-2 border-b-2 border-line">Name</th>
                    <th className="px-2 py-2 border-b-2 border-line">XP</th>
                    <th className="px-2 py-2 border-b-2 border-line">Streak</th>
                    <th className="px-2 py-2 border-b-2 border-line">Last active</th>
                    <th className="px-2 py-2 border-b-2 border-line"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="group">
                      <td className="px-4.5 py-2.5 border-b border-line">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 shrink-0 rounded-full text-white grid place-items-center font-head font-black text-xs" style={{ background: avatarColor(s.id) }}>
                            {initials(s.full_name)}
                          </span>
                          <b className="font-bold">{s.full_name || 'Unnamed'}</b>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 border-b border-line font-head font-extrabold whitespace-nowrap"><Lightning weight="fill" className="inline text-indigo" /> {s.xp}</td>
                      <td className="px-2 py-2.5 border-b border-line font-head font-extrabold whitespace-nowrap"><Fire weight="fill" className="inline text-warn" /> {s.streak}</td>
                      <td className="px-2 py-2.5 border-b border-line text-muted whitespace-nowrap">{relativeDay(s.last_active)}</td>
                      <td className="px-2 py-2.5 border-b border-line text-right">
                        <button
                          onClick={() => setConfirm({ remove: s })}
                          aria-label={`Remove ${s.full_name} from class`}
                          title="Remove from class"
                          className="w-9 h-9 grid place-items-center rounded-xl text-muted hover:text-err-ink hover:bg-err-soft cursor-pointer"
                        >
                          <UserMinus weight="bold" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-[24px] border-2 border-line bg-surface p-4.5 flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <h2 className="m-0 font-head font-black text-[19px]">Homework</h2>
            <Link to={`/teacher/progress?class=${cls.id}`} className="ml-auto text-sm flex items-center gap-1"><ChartBar weight="bold" /> Progress</Link>
            <button
              onClick={() => setConfirm('assign')}
              className="min-h-10 px-3.5 rounded-xl bg-primary text-white shadow-[0_3px_0_var(--primary-dk)] font-head font-black text-[13px] flex gap-1.5 items-center cursor-pointer active:translate-y-[3px] active:shadow-none"
            >
              <Plus weight="bold" /> Assign
            </button>
          </div>
          {hw.as.length === 0 ? (
            <div className="p-5 rounded-[18px] border-2 border-dashed border-line text-muted text-center">No homework yet. Assign a published lesson to this class.</div>
          ) : (
            [...hw.as].reverse().map((a) => {
              const done = students.filter((s) => {
                const st = studentHomework(a, hw.rs.filter((r) => r.student_id === s.id)).status
                return st === 'done' || st === 'late'
              }).length
              const pct = students.length ? Math.round((done / students.length) * 100) : 0
              const graded = a.mode === 'graded'
              return (
                <div key={a.id} className="p-3.5 rounded-[18px] border-2 border-line flex flex-col gap-2">
                  <div className="flex gap-2 items-center">
                    <b className="font-head font-extrabold text-base flex-1 min-w-0 truncate">{a.lesson?.title ?? 'Lesson removed'}</b>
                    <span className={`px-2.5 py-0.5 rounded-full font-head font-black text-[11px] uppercase tracking-[.04em] ${graded ? 'bg-primary-soft text-primary-ink' : 'bg-indigo-soft text-indigo-ink'}`}>
                      {graded ? 'Graded' : 'Completion'}
                    </span>
                    <button onClick={() => setConfirm({ unassign: a })} aria-label="Remove homework" className="w-8 h-8 grid place-items-center rounded-lg text-muted hover:text-err-ink hover:bg-err-soft cursor-pointer">
                      <Trash weight="bold" />
                    </button>
                  </div>
                  <div className="flex gap-2.5 items-center text-[13px] text-muted font-semibold">
                    <span>{dueLabel(a.due_at)}</span>
                    <span className="ml-auto">{done}/{students.length} done</span>
                  </div>
                  <div className="h-2 rounded bg-surface-2 overflow-hidden">
                    <motion.div className="h-full bg-ok rounded" initial={{ width: 0 }} animate={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })
          )}
          <button
            onClick={() => setConfirm('delete')}
            className="self-start mt-3 flex items-center gap-1.5 text-err-ink font-head font-extrabold text-sm px-2 py-1.5 rounded-lg hover:bg-err-soft cursor-pointer"
          >
            <Trash weight="bold" /> Delete class
          </button>
        </section>
      </div>

      <AnimatePresence>
        {confirm === 'regen' && (
          <Modal title="Make a new code?" onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">The old code <b className="text-ink">{cls.invite_code}</b> will stop working. Students already in the class stay in it.</p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                className="!min-h-12 !text-[15px]"
                loading={busy}
                onClick={() => run(async () => {
                  const r = await supabase.rpc('regenerate_invite_code', { class_uuid: cls.id })
                  await reload()
                  return r
                }, 'New code ready')}
              >
                New code
              </Button>
            </div>
          </Modal>
        )}
        {confirm === 'rename' && (
          <Modal title="Rename class" onClose={() => setConfirm(null)}>
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newName.trim()) return
                run(async () => {
                  const r = await supabase.from('classes').update({ name: newName.trim() }).eq('id', cls.id)
                  await reload()
                  return r
                }, 'Class renamed')
              }}
            >
              <TextField label="Class name" maxLength={60} autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} />
              <div className="flex gap-2.5 justify-end">
                <Button type="button" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                <Button type="submit" className="!min-h-12 !text-[15px]" loading={busy}>Save</Button>
              </div>
            </form>
          </Modal>
        )}
        {confirm === 'delete' && (
          <Modal title={`Delete ${cls.name}?`} onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">
              This removes the class and its homework. Students keep their accounts and XP. <b className="text-err-ink">This can't be undone.</b>
            </p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                variant="danger"
                className="!min-h-12 !text-[15px]"
                loading={busy}
                onClick={async () => {
                  setBusy(true)
                  const { error } = await supabase.from('classes').delete().eq('id', cls.id)
                  setBusy(false)
                  if (error) return setToast(error.message)
                  nav('/teacher', { replace: true })
                }}
              >
                Delete class
              </Button>
            </div>
          </Modal>
        )}
        {confirm === 'assign' && (
          <AssignModal
            classId={cls.id}
            onClose={() => setConfirm(null)}
            onAssigned={(m) => {
              setConfirm(null)
              setToast(m)
              loadHw()
            }}
          />
        )}
        {confirm && typeof confirm === 'object' && 'unassign' in confirm && (
          <Modal title="Remove this homework?" onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">
              “{confirm.unassign.lesson?.title}” stops being homework for {cls.name}. Students keep their XP and their results stay in their history.
            </p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                variant="danger"
                className="!min-h-12 !text-[15px]"
                loading={busy}
                onClick={() => run(async () => {
                  const r = await supabase.from('assignments').delete().eq('id', confirm.unassign.id)
                  await loadHw()
                  return r
                }, 'Homework removed')}
              >
                Remove
              </Button>
            </div>
          </Modal>
        )}
        {confirm && typeof confirm === 'object' && 'remove' in confirm && (
          <Modal title={`Remove ${confirm.remove.full_name}?`} onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">They leave {cls.name} but keep their account. They can rejoin with the code.</p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                variant="danger"
                className="!min-h-12 !text-[15px]"
                loading={busy}
                onClick={() => run(async () => {
                  const r = await supabase.from('class_members').delete().eq('class_id', cls.id).eq('student_id', confirm.remove.id)
                  await Promise.all([loadStudents(), reload()])
                  return r
                }, 'Student removed')}
              >
                Remove
              </Button>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-6 left-1/2 z-50 px-4.5 py-3 rounded-2xl bg-ink text-bg font-bold shadow-xl whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
