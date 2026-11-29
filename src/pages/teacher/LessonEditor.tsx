import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowUp, DotsSixVertical, PlusCircle, RocketLaunch, Trash, WarningCircle, X } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { validatePill, type Pill, type PillContent, type PillType } from '../../lib/pills'
import { PILL_META, PILL_ORDER, PillIcon, blankPill, pillSummary } from '../../components/pillMeta'
import { Button } from '../../components/ui'
import { Splash } from '../../auth/guards'
import { Modal } from './Dashboard'
import { GapForm, InfoForm, ListenForm, MatchForm, McForm, OrderForm, SpeakForm } from './PillForms'
import {
  GapView, InfoView, ListenView, MatchView, McView, OrderView, SpeakView, emptyValue, type Value,
} from '../student/player/PillViews'

export type DraftPill = { key: string; id?: string; type: PillType; content: PillContent[PillType] }
type Meta = { title: string; level: string; topic: string; status: 'draft' | 'published' }

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const newKey = () => Math.random().toString(36).slice(2, 10)

export default function LessonEditor() {
  const { id } = useParams()
  const isNew = id === 'new'
  const nav = useNavigate()
  const [meta, setMeta] = useState<Meta | null>(isNew ? { title: '', level: 'B1', topic: '', status: 'draft' } : null)
  const [pills, setPills] = useState<DraftPill[]>(isNew ? [{ key: newKey(), type: 'info', content: blankPill('info') }] : [])
  const [sel, setSel] = useState<string | null>(pills[0]?.key ?? null)
  const [dirty, setDirty] = useState(false)
  const [picker, setPicker] = useState(false)
  const [saving, setSaving] = useState<null | 'draft' | 'published'>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [confirm, setConfirm] = useState<null | 'leave' | 'delete'>(null)
  const [drag, setDrag] = useState<number | null>(null)

  useEffect(() => {
    if (isNew) return
    Promise.all([
      supabase.from('lessons').select('title, level, topic, status').eq('id', id!).maybeSingle(),
      supabase.from('pills').select('id, position, type, content').eq('lesson_id', id!).order('position'),
    ]).then(([l, p]) => {
      if (!l.data) return nav('/teacher/lessons', { replace: true })
      setMeta(l.data as Meta)
      const rows = (p.data ?? []).map((x) => ({ key: x.id, id: x.id, type: x.type as PillType, content: x.content }))
      setPills(rows)
      setSel(rows[0]?.key ?? null)
    })
  }, [id, isNew, nav])

  // warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  useEffect(() => {
    if (msg?.tone !== 'ok') return
    const t = setTimeout(() => setMsg(null), 2500)
    return () => clearTimeout(t)
  }, [msg])

  const errors = useMemo(() => new Map(pills.map((p) => [p.key, validatePill(p.type, p.content)])), [pills])
  const totalErrors = [...errors.values()].reduce((n, e) => n + e.length, 0)

  if (!meta) return <Splash />
  const selIdx = pills.findIndex((p) => p.key === sel)
  const current = pills[selIdx]

  const setMetaField = (k: keyof Meta, v: string) => {
    setDirty(true)
    setMeta({ ...meta, [k]: v })
  }
  const updatePills = (fn: (p: DraftPill[]) => DraftPill[]) => {
    setDirty(true)
    setPills(fn)
  }
  const move = (from: number, to: number) =>
    updatePills((ps) => {
      if (to < 0 || to >= ps.length) return ps
      const next = [...ps]
      const [x] = next.splice(from, 1)
      next.splice(to, 0, x)
      return next
    })
  const addPill = (type: PillType) => {
    const p = { key: newKey(), type, content: blankPill(type) }
    updatePills((ps) => [...ps, p])
    setSel(p.key)
    setPicker(false)
  }
  const removePill = (key: string) => {
    const i = pills.findIndex((p) => p.key === key)
    updatePills((ps) => ps.filter((p) => p.key !== key))
    if (sel === key) setSel(pills[i + 1]?.key ?? pills[i - 1]?.key ?? null)
  }

  async function save(status: 'draft' | 'published') {
    setMsg(null)
    if (!meta!.title.trim()) return setMsg({ tone: 'err', text: 'Give the lesson a title.' })
    if (!pills.length) return setMsg({ tone: 'err', text: 'Add at least one pill.' })
    if (status === 'published' && totalErrors) {
      const bad = pills.find((p) => errors.get(p.key)!.length)!
      setSel(bad.key)
      return setMsg({ tone: 'err', text: `Fix ${totalErrors} problem${totalErrors > 1 ? 's' : ''} before publishing.` })
    }
    setSaving(status)
    const { data, error } = await supabase.rpc('save_lesson', {
      p_id: isNew ? null : id!,
      p_title: meta!.title,
      p_level: meta!.level,
      p_topic: meta!.topic,
      p_status: status,
      p_pills: pills.map((p) => ({ id: p.id ?? null, type: p.type, content: p.content })),
    })
    setSaving(null)
    if (error) return setMsg({ tone: 'err', text: error.message })
    setDirty(false)
    setMeta({ ...meta!, status })
    setMsg({ tone: 'ok', text: status === 'published' ? 'Published! Students can see it now.' : 'Draft saved' })
    if (isNew) nav(`/teacher/lessons/${data}`, { replace: true })
    else {
      // refresh ids of newly created pills
      const { data: fresh } = await supabase.from('pills').select('id, position').eq('lesson_id', id!).order('position')
      if (fresh) setPills((ps) => ps.map((p, i) => ({ ...p, id: fresh[i]?.id ?? p.id })))
    }
  }

  return (
    <div className="max-w-[1400px] flex flex-col gap-4.5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => (dirty ? setConfirm('leave') : nav('/teacher/lessons'))}
          className="text-muted font-head font-extrabold text-sm flex gap-1.5 items-center cursor-pointer"
        >
          <ArrowLeft weight="bold" /> Lessons
        </button>
        <span className={`px-2.5 py-0.5 rounded-full font-head font-black text-[11px] uppercase tracking-wider ${meta.status === 'published' ? 'bg-ok-soft text-ok-ink' : 'bg-surface-2 text-muted'}`}>
          {meta.status}
          {dirty && ' · unsaved'}
        </span>
        <div className="ml-auto flex gap-2.5">
          <Button variant="secondary" className="!min-h-12 !text-[15px] !px-4 !normal-case !tracking-normal" loading={saving === 'draft'} onClick={() => save('draft')}>
            {meta.status === 'published' ? 'Unpublish' : 'Save draft'}
          </Button>
          <Button className="!min-h-12 !text-[15px] !px-5 flex items-center gap-2" loading={saving === 'published'} onClick={() => save('published')}>
            <RocketLaunch weight="bold" /> {meta.status === 'published' ? 'Save' : 'Publish'}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role={msg.tone === 'err' ? 'alert' : 'status'}
            className={`px-4 py-3 rounded-2xl font-semibold flex items-center gap-2 ${msg.tone === 'ok' ? 'bg-ok-soft text-ok-ink' : 'bg-err-soft text-err-ink'}`}
          >
            {msg.tone === 'err' && <WarningCircle weight="fill" />} {msg.text}
            <button onClick={() => setMsg(null)} aria-label="Dismiss" className="ml-auto cursor-pointer"><X weight="bold" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1.4fr] gap-3">
        <MetaInput label="Lesson title" value={meta.title} onChange={(v) => setMetaField('title', v)} placeholder="Present perfect vs. past simple" />
        <label className="flex flex-col gap-1.5 font-head font-extrabold text-sm">
          Level
          <select value={meta.level} onChange={(e) => setMetaField('level', e.target.value)} className="min-h-12 px-3 rounded-[14px] border-2 border-line bg-surface font-bold outline-none focus:border-indigo">
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <MetaInput label="Topic" value={meta.topic} onChange={(v) => setMetaField('topic', v)} placeholder="Grammar" />
      </div>

      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_340px] items-start">
        {/* PILL LIST */}
        <section className="p-3 rounded-[22px] border-2 border-line bg-surface flex flex-col gap-1.5 min-w-0">
          <div className="px-1.5 pb-1 flex items-baseline font-head font-black">
            Pills <span className="ml-auto font-body font-semibold text-xs text-muted">{pills.length} · drag to reorder</span>
          </div>
          {pills.map((p, i) => {
            const errs = errors.get(p.key)!.length
            const on = p.key === sel
            return (
              <div
                key={p.key}
                draggable
                onDragStart={() => setDrag(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (drag !== null) move(drag, i)
                  setDrag(null)
                }}
                onClick={() => setSel(p.key)}
                className={`group p-2 rounded-2xl border-2 flex items-center gap-2 cursor-pointer ${on ? 'border-indigo bg-indigo-soft' : 'border-transparent hover:bg-surface-2'} ${drag === i ? 'opacity-50' : ''}`}
              >
                <DotsSixVertical weight="bold" className="text-muted shrink-0 cursor-grab hidden sm:block" />
                <PillIcon type={p.type} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="font-head font-extrabold text-[13px] text-muted flex items-center gap-1">
                    {i + 1} · {PILL_META[p.type].label}
                    {errs > 0 && <WarningCircle weight="fill" className="text-err" aria-label={`${errs} problems`} />}
                  </div>
                  <div className="text-sm font-semibold truncate">{pillSummary(p.type, p.content) || <span className="text-muted italic">empty</span>}</div>
                </div>
                <div className={`flex flex-col ${on ? '' : 'sm:opacity-0 group-hover:opacity-100'}`}>
                  <button aria-label="Move up" disabled={i === 0} onClick={(e) => { e.stopPropagation(); move(i, i - 1) }} className="w-7 h-6 grid place-items-center rounded-md text-muted hover:bg-surface disabled:opacity-30 cursor-pointer"><ArrowUp size={14} weight="bold" /></button>
                  <button aria-label="Move down" disabled={i === pills.length - 1} onClick={(e) => { e.stopPropagation(); move(i, i + 1) }} className="w-7 h-6 grid place-items-center rounded-md text-muted hover:bg-surface disabled:opacity-30 cursor-pointer"><ArrowDown size={14} weight="bold" /></button>
                </div>
                <button aria-label="Delete pill" onClick={(e) => { e.stopPropagation(); removePill(p.key) }} className="w-8 h-8 shrink-0 grid place-items-center rounded-lg text-muted hover:text-err-ink hover:bg-err-soft cursor-pointer">
                  <Trash weight="bold" />
                </button>
              </div>
            )
          })}
          <button
            onClick={() => setPicker(!picker)}
            disabled={pills.length >= 30}
            className="mt-1 min-h-12 rounded-2xl border-2 border-dashed border-line text-indigo-ink font-head font-extrabold flex items-center justify-center gap-2 cursor-pointer hover:bg-surface-2 disabled:opacity-50"
          >
            <PlusCircle weight="bold" size={20} /> Add pill
          </button>
          <AnimatePresence>
            {picker && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="grid grid-cols-2 gap-1.5 pt-1.5">
                  {PILL_ORDER.map((t) => (
                    <button key={t} onClick={() => addPill(t)} className="p-2 rounded-xl border-2 border-line flex items-center gap-2 text-left font-head font-extrabold text-[13px] cursor-pointer hover:border-indigo">
                      <PillIcon type={t} size={30} /> {PILL_META[t].label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* FORM */}
        <section className="p-5 rounded-[22px] border-2 border-line bg-surface flex flex-col gap-4 min-w-0">
          {current ? (
            <>
              <div className="flex items-center gap-3">
                <PillIcon type={current.type} />
                <h2 className="m-0 font-head font-black text-xl">{PILL_META[current.type].label}</h2>
                <span className="ml-auto text-muted font-semibold text-sm">Pill {selIdx + 1}</span>
              </div>
              <PillForm key={current.key} pill={current} onChange={(content) => updatePills((ps) => ps.map((p) => (p.key === current.key ? { ...p, content } : p)))} />
              {errors.get(current.key)!.length > 0 && (
                <ul className="m-0 pl-5 text-err-ink text-sm font-semibold">
                  {errors.get(current.key)!.map((e) => <li key={e}>{e}</li>)}
                </ul>
              )}
            </>
          ) : (
            <div className="text-muted text-center py-10">Add a pill to start.</div>
          )}
        </section>

        {/* PREVIEW */}
        <section className="hidden xl:flex flex-col gap-2 sticky top-6">
          <div className="font-head font-extrabold text-xs uppercase tracking-[.08em] text-muted text-center">Live preview</div>
          <div className="rounded-[36px] border-[10px] border-ink bg-bg h-[640px] overflow-auto p-4 flex flex-col gap-4">
            {current && errors.get(current.key)!.length === 0 ? (
              <Preview key={current.key + JSON.stringify(current.content)} pill={current} />
            ) : (
              <div className="m-auto text-center text-muted text-sm px-4">Fill in the pill to see how students will see it.</div>
            )}
          </div>
        </section>
      </div>

      {!isNew && (
        <button onClick={() => setConfirm('delete')} className="self-start mt-4 flex items-center gap-1.5 text-err-ink font-head font-extrabold text-sm px-2 py-1.5 rounded-lg hover:bg-err-soft cursor-pointer">
          <Trash weight="bold" /> Delete lesson
        </button>
      )}

      <AnimatePresence>
        {confirm === 'leave' && (
          <Modal title="Leave without saving?" onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">Your changes to this lesson will be lost.</p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => nav('/teacher/lessons')}>Leave</Button>
              <Button className="!min-h-12 !text-[15px]" onClick={() => setConfirm(null)}>Keep editing</Button>
            </div>
          </Modal>
        )}
        {confirm === 'delete' && (
          <Modal title="Delete this lesson?" onClose={() => setConfirm(null)}>
            <p className="m-0 text-muted">
              It disappears for students, along with its homework and results. <b className="text-err-ink">This can't be undone.</b>
            </p>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button
                variant="danger"
                className="!min-h-12 !text-[15px]"
                onClick={async () => {
                  const { error } = await supabase.from('lessons').delete().eq('id', id!)
                  if (error) return setMsg({ tone: 'err', text: error.message })
                  nav('/teacher/lessons', { replace: true })
                }}
              >
                Delete lesson
              </Button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  )
}

function MetaInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-1.5 font-head font-extrabold text-sm">
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={120} className="min-h-12 px-3.5 rounded-[14px] border-2 border-line bg-surface font-bold text-base outline-none focus:border-indigo" />
    </label>
  )
}

function PillForm({ pill, onChange }: { pill: DraftPill; onChange: (c: PillContent[PillType]) => void }) {
  const p = { value: pill.content as never, onChange: onChange as never }
  switch (pill.type) {
    case 'info': return <InfoForm {...p} />
    case 'mc': return <McForm {...p} />
    case 'gap': return <GapForm {...p} />
    case 'order': return <OrderForm {...p} />
    case 'match': return <MatchForm {...p} />
    case 'listen': return <ListenForm {...p} />
    case 'speak': return <SpeakForm {...p} />
  }
}

/** The real student view, playable, inside a phone frame. */
function Preview({ pill: d }: { pill: DraftPill }) {
  const { profile } = useAuth()
  const pill = { id: d.id ?? d.key, position: 0, type: d.type, content: d.content } as Pill
  const [value, setValue] = useState<Value>(emptyValue(pill))
  const props = { value, onChange: setValue, locked: false, buddy: profile?.buddy ?? 'dog', preview: true }
  return (
    <>
      {pill.type === 'info' && <InfoView pill={pill as Pill<'info'>} {...props} />}
      {pill.type === 'mc' && <McView pill={pill as Pill<'mc'>} {...props} />}
      {pill.type === 'gap' && <GapView pill={pill as Pill<'gap'>} {...props} />}
      {pill.type === 'order' && <OrderView pill={pill as Pill<'order'>} {...props} />}
      {pill.type === 'match' && <MatchView pill={pill as Pill<'match'>} {...props} />}
      {pill.type === 'listen' && <ListenView pill={pill as Pill<'listen'>} {...props} />}
      {pill.type === 'speak' && <SpeakView pill={pill as Pill<'speak'>} {...props} />}
    </>
  )
}
