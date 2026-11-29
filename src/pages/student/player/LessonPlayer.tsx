import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Lightning, X } from '@phosphor-icons/react'
import { supabase } from '../../../lib/supabase'
import { useAuth } from '../../../auth/AuthProvider'
import { PILL_LABELS, type Pill } from '../../../lib/pills'
import { Buddy, type BuddyKind } from '../../../components/Buddy'
import { Button } from '../../../components/ui'
import { Splash } from '../../../auth/guards'
import { Modal } from '../../teacher/Dashboard'
import {
  GapView, InfoView, ListenView, MatchView, McView, OrderView, SpeakView,
  emptyValue, grade, isAnswered, type Grade, type Value,
} from './PillViews'
import Complete from './Complete'
import { loadMistakes } from '../../../lib/mistakes'

const OK_TITLES = ['Nice!', 'Great job!', 'Exactly right!', 'You nailed it!', 'Perfect!', 'Brilliant!', 'Lovely!']

type Lesson = { id: string; title: string; level: string }
type Attempt = { pill_id: string; correct: boolean; answer: Value; scored: boolean }
export type Finish = { score: number; correct: number; scored: number; xp_earned: number; streak: number; streak_up: boolean }

export default function LessonPlayer({ review = false }: { review?: boolean }) {
  const { id } = useParams()
  const assignment = useSearchParams()[0].get('hw')
  const nav = useNavigate()
  const { profile, refreshProfile } = useAuth()
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [pills, setPills] = useState<Pill[] | null>(null)
  const [missing, setMissing] = useState(false)
  const [idx, setIdx] = useState(0)
  const [value, setValue] = useState<Value>(null)
  const [feedback, setFeedback] = useState<Grade | null>(null)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [confirmExit, setConfirmExit] = useState(false)
  const [finish, setFinish] = useState<Finish | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (review) {
      loadMistakes().then((ps) => {
        if (!ps.length) return setMissing(true)
        setLesson({ id: 'review', title: 'Review: your mistakes', level: '' })
        setPills(ps)
        setValue(emptyValue(ps[0]))
      })
      return
    }
    Promise.all([
      supabase.from('lessons').select('id, title, level').eq('id', id!).maybeSingle(),
      supabase.from('pills').select('id, position, type, content').eq('lesson_id', id!).order('position'),
    ]).then(([l, p]) => {
      if (!l.data || !p.data?.length) return setMissing(true)
      setLesson(l.data as Lesson)
      setPills(p.data as Pill[])
      setValue(emptyValue(p.data[0] as Pill))
    })
  }, [id, review])

  const pill = pills?.[idx]
  const buddy = profile!.buddy

  async function save(all: Attempt[]) {
    const scored = all.filter((a) => a.scored)
    const correct = scored.filter((a) => a.correct).length
    const score = scored.length ? Math.round((correct / scored.length) * 100) : 100
    setSaving(true)
    setSaveError(null)
    const payload = scored.map(({ pill_id, correct, answer }) => ({ pill_id, correct, answer }))
    const { data, error } = review
      ? await supabase.rpc('complete_review', { p_attempts: payload })
      : await supabase.rpc('complete_lesson', { p_lesson: id!, p_score: score, p_attempts: payload, p_assignment: assignment })
    setSaving(false)
    if (error) return setSaveError("Couldn't save your result. Check your connection and try again.")
    const r = data as { xp_earned: number; streak: number; streak_up: boolean }
    setFinish({ score, correct, scored: scored.length, ...r })
    refreshProfile()
  }

  function advance(record: Attempt) {
    const all = [...attempts, record]
    setAttempts(all)
    setFeedback(null)
    if (idx + 1 >= pills!.length) return save(all)
    const next = pills![idx + 1]
    setIdx(idx + 1)
    setValue(emptyValue(next))
  }

  function check() {
    if (!pill) return
    if (pill.type === 'info') return advance({ pill_id: pill.id, correct: true, answer: null, scored: false })
    if (!isAnswered(pill, value)) return
    setFeedback(grade(pill, value))
  }

  // "I can't speak right now" skips without penalty
  useEffect(() => {
    if (pill?.type === 'speak' && value === 'skipped') advance({ pill_id: pill.id, correct: true, answer: null, scored: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  // Enter = Check / Continue
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || confirmExit || finish || e.isComposing) return
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA' && !e.metaKey && !e.ctrlKey) return
      e.preventDefault()
      if (feedback) advance({ pill_id: pill!.id, correct: feedback.correct, answer: value, scored: feedback.scored })
      else check()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const progress = useMemo(() => (pills ? ((idx + (feedback ? 1 : 0)) / pills.length) * 100 : 0), [pills, idx, feedback])

  if (missing)
    return (
      <div className="min-h-svh grid place-items-center px-4 text-center">
        <div className="flex flex-col items-center gap-3">
          <Buddy kind={buddy} mood={review ? 'cheer' : 'oops'} size={100} />
          <p className="m-0 text-muted">{review ? 'No mistakes to review — nice work!' : "This lesson isn't available."}</p>
          <Button variant="secondary" onClick={() => nav(review ? '/today' : '/lessons')}>{review ? 'Back home' : 'Back to lessons'}</Button>
        </div>
      </div>
    )
  if (finish) return <Complete lesson={lesson!} result={finish} buddy={buddy} onDone={() => nav('/today', { replace: true })} />
  if (!pills || !pill || !lesson) return <Splash />

  const answered = pill.type === 'info' || isAnswered(pill, value)
  const props = { value, onChange: setValue, locked: !!feedback, buddy }

  return (
    <div className="min-h-svh bg-bg flex flex-col">
      <div className="pt-6 sm:pt-11 px-4 pb-2 flex items-center gap-3 max-w-[720px] w-full mx-auto">
        <button onClick={() => setConfirmExit(true)} aria-label="Quit lesson" className="w-12 h-12 shrink-0 rounded-[14px] text-muted grid place-items-center hover:bg-surface-2 cursor-pointer">
          <X weight="bold" size={26} />
        </button>
        <div className="flex-1 h-[18px] rounded-full bg-surface-2 overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <motion.div
            className="h-full rounded-full bg-primary shadow-[inset_0_-5px_0_rgba(0,0,0,.12)]"
            animate={{ width: `${Math.max(progress, 3)}%` }}
            transition={{ type: 'spring', stiffness: 160, damping: 18 }}
          />
        </div>
        <span className="font-head font-black text-[15px] text-muted min-w-8 text-right">
          {idx + 1}/{pills.length}
        </span>
      </div>

      <div className="flex-1 overflow-auto px-5 pt-3.5 pb-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={pill.id}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.22 }}
            className="max-w-[600px] mx-auto flex flex-col gap-[18px]"
          >
            <div className="font-head font-black text-sm tracking-[.08em] uppercase text-indigo-ink">{PILL_LABELS[pill.type].step}</div>
            {pill.type === 'info' && <InfoView pill={pill as Pill<'info'>} {...props} />}
            {pill.type === 'mc' && <McView pill={pill as Pill<'mc'>} {...props} />}
            {pill.type === 'gap' && <GapView pill={pill as Pill<'gap'>} {...props} />}
            {pill.type === 'order' && <OrderView pill={pill as Pill<'order'>} {...props} />}
            {pill.type === 'match' && <MatchView pill={pill as Pill<'match'>} {...props} />}
            {pill.type === 'listen' && <ListenView pill={pill as Pill<'listen'>} {...props} />}
            {pill.type === 'speak' && <SpeakView pill={pill as Pill<'speak'>} {...props} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {saveError ? (
        <div className="px-5 pt-3.5 pb-7 border-t-2 border-line flex flex-col gap-3 items-center">
          <div className="text-err-ink font-semibold text-center">{saveError}</div>
          <Button className="w-full max-w-[600px]" loading={saving} onClick={() => save(attempts)}>Try again</Button>
        </div>
      ) : !feedback ? (
        <div className="px-5 pt-3.5 pb-7 border-t-2 border-line">
          <Button className="block w-full max-w-[600px] mx-auto" disabled={!answered} loading={saving} onClick={check}>
            {pill.type === 'info' ? 'Got it' : 'Check'}
          </Button>
        </div>
      ) : (
        <FeedbackSheet
          grade={feedback}
          buddy={buddy}
          okTitle={OK_TITLES[idx % OK_TITLES.length]}
          xp={review ? 5 : 10}
          loading={saving}
          onNext={() => advance({ pill_id: pill.id, correct: feedback.correct, answer: value, scored: feedback.scored })}
        />
      )}

      <AnimatePresence>
        {confirmExit && (
          <Modal title="Quit this lesson?" onClose={() => setConfirmExit(false)}>
            <div className="flex items-center gap-3">
              <Buddy kind={buddy} mood="worried" size={72} />
              <p className="m-0 text-muted">Your progress in this lesson will be lost.</p>
            </div>
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => nav(-1)}>Quit</Button>
              <Button className="!min-h-12 !text-[15px]" onClick={() => setConfirmExit(false)}>Keep going</Button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  )
}

function FeedbackSheet({ grade, buddy, okTitle, onNext, loading, xp }: { grade: Grade; buddy: BuddyKind; okTitle: string; onNext: () => void; loading: boolean; xp: number }) {
  const ok = grade.correct
  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className={`px-5 pt-[18px] pb-7 rounded-t-[28px] border-t-[3px] ${ok ? 'bg-ok-soft border-ok' : 'bg-err-soft border-err'}`}
      role="status"
    >
      <div className="max-w-[600px] mx-auto flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <Buddy kind={buddy} mood={ok ? 'cheer' : 'oops'} size={60} />
          <div className={`flex-1 font-head font-black text-2xl ${ok ? 'text-ok-ink' : 'text-err-ink'}`}>{ok ? okTitle : 'Not quite'}</div>
          {ok && grade.scored && (
            <div className="flex gap-1 items-center font-head font-black text-ok-ink">
              <Lightning weight="fill" /> +{xp} XP
            </div>
          )}
        </div>
        {!ok && (
          <>
            <div className="text-err-ink text-[15px] font-semibold">Correct answer:</div>
            <div className="font-head font-black text-xl leading-tight">{grade.correctText}</div>
          </>
        )}
        {grade.explain && <div className="text-muted text-sm">{grade.explain}</div>}
        <Button variant={ok ? 'primary' : 'danger'} loading={loading} onClick={onNext} className={`mt-1 ${ok ? '!bg-ok !shadow-[0_5px_0_var(--ok-dk)]' : ''}`}>
          {ok ? 'Continue' : 'Got it'}
        </Button>
      </div>
    </motion.div>
  )
}
