import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MagnifyingGlass, PaperPlaneTilt, PencilSimple, Pill as PillIco, Plus, Sparkle, Tag } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { Buddy } from '../../components/Buddy'
import { PageTitle } from '../../components/Shells'
import { Button } from '../../components/ui'
import { Splash } from '../../auth/guards'
import { LevelTag } from '../student/LessonCard'
import { AnimatePresence } from 'framer-motion'
import AssignModal from './AssignModal'
import { Toast, useToast } from '../../components/Toast'

type Row = { id: string; title: string; level: string; topic: string; status: 'draft' | 'published'; updated_at: string; pills: number }
const LEVELS = ['All', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const STATUSES = ['All', 'Draft', 'Published']

export default function Library() {
  const nav = useNavigate()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('All')
  const [status, setStatus] = useState('All')
  const [assign, setAssign] = useState<string | null>(null)
  const [toast, setToast] = useToast()

  useEffect(() => {
    supabase
      .from('lessons')
      .select('id, title, level, topic, status, updated_at, pills(count)')
      .order('updated_at', { ascending: false })
      .then(({ data }) =>
        setRows((data ?? []).map((l) => ({ ...l, pills: (l.pills as unknown as { count: number }[])[0]?.count ?? 0 }) as Row)),
      )
  }, [])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (rows ?? []).filter(
      (l) =>
        (level === 'All' || l.level === level) &&
        (status === 'All' || l.status === status.toLowerCase()) &&
        (!term || l.title.toLowerCase().includes(term) || l.topic.toLowerCase().includes(term)),
    )
  }, [rows, q, level, status])

  if (!rows) return <Splash />

  return (
    <div className="max-w-[1240px] flex flex-col gap-5">
      <PageTitle title="Lessons">
        <Button variant="secondary" className="!min-h-12 !text-[15px] !px-4 !normal-case !tracking-normal flex items-center gap-2" onClick={() => nav('/teacher/import')}>
          <Sparkle weight="bold" /> Import from AI
        </Button>
        <Button className="!min-h-12 !text-[15px] !px-5 flex items-center gap-2" onClick={() => nav('/teacher/lessons/new')}>
          <Plus weight="bold" /> New lesson
        </Button>
      </PageTitle>

      {rows.length > 0 && (
        <div className="flex flex-wrap gap-2.5 items-center">
          <label className="flex-[1_1_240px] min-h-12 px-3.5 rounded-[14px] border-2 border-line bg-surface flex items-center gap-2 focus-within:border-indigo">
            <MagnifyingGlass weight="bold" className="text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons or topics" className="flex-1 min-w-0 bg-transparent outline-none font-medium" />
          </label>
          <Chips options={LEVELS} value={level} onChange={setLevel} />
          <Chips options={STATUSES} value={status} onChange={setStatus} />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="p-8 rounded-[24px] border-2 border-dashed border-line flex flex-col items-center gap-3 text-center">
          <Buddy kind="cat" mood="sleepy" size={100} />
          <h2 className="m-0 font-head font-black text-2xl">No lessons yet</h2>
          <p className="m-0 text-muted max-w-[440px]">Build one pill by pill, or ask an AI to write it and import it here.</p>
          <div className="flex gap-2.5 flex-wrap justify-center">
            <Button variant="secondary" onClick={() => nav('/teacher/import')}>Import from AI</Button>
            <Button onClick={() => nav('/teacher/lessons/new')}>New lesson</Button>
          </div>
        </div>
      ) : shown.length === 0 ? (
        <div className="p-8 rounded-[24px] border-2 border-dashed border-line flex flex-col items-center gap-2 text-center">
          <Buddy kind="cat" mood="oops" size={96} />
          <div className="font-head font-black text-xl">No lessons match that</div>
          <div className="text-muted">Try another level or clear the search.</div>
          <Button variant="ghost" onClick={() => { setQ(''); setLevel('All'); setStatus('All') }}>Clear filters</Button>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4">
          {shown.map((l) => (
            <div key={l.id} className="p-4.5 rounded-[22px] border-2 border-line bg-surface shadow-[0_4px_0_var(--line)] flex flex-col gap-2.5">
              <div className="flex gap-2 items-center">
                <LevelTag level={l.level} />
                <span
                  className={`px-2.5 py-0.5 rounded-full font-head font-black text-[11px] uppercase tracking-wider ${l.status === 'published' ? 'bg-ok-soft text-ok-ink' : 'bg-surface-2 text-muted'}`}
                >
                  {l.status}
                </span>
              </div>
              <Link to={`/teacher/lessons/${l.id}`} className="font-head font-black text-lg leading-tight text-ink">{l.title}</Link>
              <div className="flex gap-3 text-[13px] text-muted font-semibold flex-wrap">
                {l.topic && <span className="flex items-center gap-1"><Tag weight="bold" /> {l.topic}</span>}
                <span className="flex items-center gap-1"><PillIco weight="bold" /> {l.pills} pills</span>
              </div>
              <div className="mt-auto pt-1 flex gap-2">
                <Link to={`/teacher/lessons/${l.id}`} className="flex-1 min-h-11 rounded-xl border-2 border-line font-head font-extrabold text-sm text-indigo-ink flex items-center justify-center gap-1.5 hover:no-underline hover:bg-surface-2">
                  <PencilSimple weight="bold" /> Edit
                </Link>
                <button
                  onClick={() => setAssign(l.id)}
                  disabled={l.status !== 'published'}
                  title={l.status !== 'published' ? 'Publish it first' : undefined}
                  className="flex-1 min-h-11 rounded-xl border-2 border-line font-head font-extrabold text-sm text-indigo-ink flex items-center justify-center gap-1.5 cursor-pointer hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <PaperPlaneTilt weight="bold" /> Assign
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <AnimatePresence>
        {assign && (
          <AssignModal
            lessonId={assign}
            onClose={() => setAssign(null)}
            onAssigned={(m) => {
              setAssign(null)
              setToast(m)
            }}
          />
        )}
      </AnimatePresence>
      <Toast text={toast} />
    </div>
  )
}

function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex p-1 rounded-[14px] border-2 border-line bg-surface gap-0.5 overflow-x-auto">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`px-3 min-h-9 rounded-[10px] font-head font-extrabold text-sm cursor-pointer whitespace-nowrap ${value === o ? 'bg-ink text-bg' : 'text-muted hover:bg-surface-2'}`}
        >
          {o}
        </button>
      ))}
    </div>
  )
}
