import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle, Circle, PaperPlaneTilt, Plus, UsersThree, X } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { Buddy } from '../../components/Buddy'
import { Button, TextField } from '../../components/ui'
import { PageTitle } from '../../components/Shells'
import { MAX_CLASSES, classStyle } from '../../lib/classStyle'
import { Splash } from '../../auth/guards'
import { useClasses } from './useClasses'
import AssignModal from './AssignModal'
import { Toast, useToast } from '../../components/Toast'
import { grade, loadAssignments, loadResults, type Assignment, type Result } from '../../lib/homework'

type ClassStats = Record<string, { pending: number; avg: number | null }>

function classStats(as: Assignment[], rs: Result[]): ClassStats {
  const out: ClassStats = {}
  for (const a of as) {
    const s = (out[a.class_id] ??= { pending: 0, avg: null })
    if (new Date(a.due_at).getTime() > Date.now()) s.pending++
  }
  // average of each student's best grade per homework
  const best = new Map<string, { cls: string; g: number }>()
  for (const r of rs) {
    const a = as.find((x) => x.id === r.assignment_id)
    if (!a) continue
    const k = `${a.id}:${r.student_id}`
    const g = grade(r)
    if (!best.has(k) || best.get(k)!.g < g) best.set(k, { cls: a.class_id, g })
  }
  const sums: Record<string, number[]> = {}
  for (const { cls, g } of best.values()) (sums[cls] ??= []).push(g)
  for (const [cls, gs] of Object.entries(sums)) (out[cls] ??= { pending: 0, avg: null }).avg = Math.round(gs.reduce((a, b) => a + b, 0) / gs.length)
  return out
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 19 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const { profile } = useAuth()
  const { classes, reload } = useClasses()
  const [creating, setCreating] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [stats, setStats] = useState<ClassStats>({})
  const [toast, setToast] = useToast()
  const nav = useNavigate()

  async function loadStats() {
    const as = await loadAssignments()
    setStats(classStats(as, await loadResults(as.map((a) => a.id))))
  }
  useEffect(() => {
    loadStats()
  }, [])

  if (!classes) return <Splash />
  const first = profile!.full_name.split(' ')[0]
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const full = classes.length >= MAX_CLASSES
  const totalStudents = classes.reduce((n, c) => n + c.students, 0)

  const steps = [
    { done: classes.length > 0, text: 'Create your first class', action: () => setCreating(true) },
    { done: totalStudents > 0, text: 'Share the invitation code with your students', action: classes[0] ? () => nav(`/teacher/class/${classes[0].id}`) : undefined },
    { done: Object.values(stats).some((x) => x.pending > 0 || x.avg !== null), text: 'Create a lesson and assign it as homework', action: () => nav('/teacher/lessons'), soon: false },
  ]

  return (
    <div className="max-w-[1240px] flex flex-col gap-7">
      <PageTitle eyebrow={today} title={`${greeting()}${first ? `, ${first}` : ''}`}>
        {classes.length > 0 && (
          <Button variant="secondary" onClick={() => setAssigning(true)} className="!min-h-12 !text-[15px] !px-4 !normal-case !tracking-normal flex items-center gap-2">
            <PaperPlaneTilt weight="bold" /> Assign homework
          </Button>
        )}
        <Button onClick={() => setCreating(true)} disabled={full} title={full ? `Up to ${MAX_CLASSES} classes` : undefined} className="!min-h-12 !text-[15px] !px-5 flex items-center gap-2">
          <Plus weight="bold" /> New class
        </Button>
      </PageTitle>

      {classes.length === 0 ? (
        <div className="p-8 rounded-[24px] border-2 border-dashed border-line flex flex-col items-center gap-3 text-center">
          <Buddy kind="dog" mood="sleepy" size={110} />
          <h2 className="m-0 font-head font-black text-2xl">No classes yet</h2>
          <p className="m-0 text-muted max-w-[420px]">Create a class and you'll get an invitation code like ENG-4K7P to share with your students.</p>
          <Button onClick={() => setCreating(true)} className="mt-2">Create a class</Button>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
          {classes.map((c, i) => {
            const st = classStyle(i)
            return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link
                  to={`/teacher/class/${c.id}`}
                  className="block rounded-[24px] border-2 border-line bg-surface shadow-[0_5px_0_var(--line)] overflow-hidden no-underline hover:no-underline text-ink active:translate-y-[5px] active:shadow-none transition-transform"
                >
                  <div className="h-24 relative flex items-end px-4 pb-3.5" style={{ background: st.color }}>
                    <div className="font-head font-black text-[22px] text-white pr-20 truncate">{c.name}</div>
                    <div className="absolute right-2.5 -bottom-3.5">
                      <Buddy kind={st.buddy} size={78} />
                    </div>
                  </div>
                  <div className="p-4 grid grid-cols-3 gap-2">
                    <Stat value={c.students} label="students" />
                    <Stat value={stats[c.id]?.pending ?? 0} label="open hw" />
                    <Stat value={stats[c.id]?.avg != null ? `${stats[c.id].avg}%` : '—'} label="avg score" />
                  </div>
                </Link>
              </motion.div>
            )
          })}
          {!full && (
            <button
              onClick={() => setCreating(true)}
              className="min-h-[190px] rounded-[24px] border-2 border-dashed border-line text-muted font-head font-extrabold flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-surface"
            >
              <Plus size={28} weight="bold" />
              New class
              <span className="font-body font-medium text-sm">{MAX_CLASSES - classes.length} left</span>
            </button>
          )}
        </div>
      )}

      <div className="p-5 rounded-[24px] border-2 border-line bg-surface flex flex-col gap-2.5 max-w-[640px]">
        <h3 className="m-0 font-head font-black text-[19px]">Getting started</h3>
        {steps.map((s) => (
          <button
            key={s.text}
            onClick={s.action}
            disabled={!s.action || s.done}
            className="flex items-center gap-3 min-h-12 text-left rounded-xl px-1 enabled:cursor-pointer enabled:hover:bg-surface-2"
          >
            {s.done ? <CheckCircle size={26} weight="fill" className="text-ok shrink-0" /> : <Circle size={26} weight="bold" className="text-line shrink-0" />}
            <span className={s.done ? 'line-through text-muted' : 'font-semibold'}>{s.text}</span>
            {s.soon && <span className="ml-auto text-[11px] uppercase tracking-wider font-head font-extrabold px-2 py-0.5 rounded-md bg-surface-2 text-muted">soon</span>}
          </button>
        ))}
      </div>

      <AnimatePresence>
        {assigning && (
          <AssignModal
            onClose={() => setAssigning(false)}
            onAssigned={(m) => {
              setAssigning(false)
              setToast(m)
              loadStats()
            }}
          />
        )}
        {creating && (
          <CreateClassModal
            onClose={() => setCreating(false)}
            onCreated={async (id) => {
              setCreating(false)
              await reload()
              nav(`/teacher/class/${id}`)
            }}
          />
        )}
      </AnimatePresence>
      <Toast text={toast} />
    </div>
  )
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div>
      <div className="font-head font-black text-[22px]">{value}</div>
      <div className="text-xs text-muted font-semibold">{label}</div>
    </div>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-[min(480px,100%)] p-6 rounded-[28px] bg-surface shadow-[0_30px_60px_rgba(0,0,0,.3)] flex flex-col gap-4"
      >
        <div className="flex items-center">
          <h2 className="m-0 font-head font-black text-[22px]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="ml-auto w-10 h-10 grid place-items-center rounded-xl hover:bg-surface-2 cursor-pointer">
            <X weight="bold" size={20} />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  )
}

function CreateClassModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function create() {
    if (!name.trim()) return setError('Give the class a name, e.g. "1º Bach B".')
    setBusy(true)
    // teacher_id and invite_code are set by the database
    const { data, error } = await supabase.from('classes').insert({ name: name.trim() } as never).select('id').single()
    setBusy(false)
    if (error) return setError(error.message.includes('up to 4') ? 'You can have up to 4 classes.' : error.message)
    onCreated(data.id)
  }

  return (
    <Modal title="New class" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          create()
        }}
      >
        <TextField label="Class name" placeholder="1º Bach B" maxLength={60} autoFocus value={name} error={error} onChange={(e) => setName(e.target.value)} />
        <p className="m-0 text-sm text-muted flex gap-2 items-center">
          <UsersThree size={18} weight="fill" className="text-indigo shrink-0" />
          You'll get an invitation code to share with the students.
        </p>
        <div className="flex gap-2.5 justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy} className="!min-h-12 !text-[15px]">Create class</Button>
        </div>
      </form>
    </Modal>
  )
}
