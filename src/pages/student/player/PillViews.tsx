import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Lightbulb, Microphone, SpeakerHigh, Stop, CheckCircle } from '@phosphor-icons/react'

/** Snail icon for "play slowly" (not in this Phosphor version). */
function Snail({ size = 24 }: { size?: number; weight?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden>
      <path d="M232 192H96a72 72 0 1 1 72-72v48a8 8 0 0 0 16 0v-48a88 88 0 0 0-12-44.4L188 48a16 16 0 1 1 14 8l-16 30a87 87 0 0 1 14 34v56h32a8 8 0 0 1 0 16Zm-96-72a40 40 0 1 0-40 40 40 40 0 0 0 40-40Zm-24 0a16 16 0 1 1-16-16 16 16 0 0 1 16 16Z" />
    </svg>
  )
}
import type { Pill, PillContent } from '../../../lib/pills'
import { compareSpeech, sameText, sentenceWords, shuffle } from '../../../lib/pills'
import { canListen, listenOnce, say } from '../../../lib/speech'
import { Buddy, type BuddyKind, type BuddyMood } from '../../../components/Buddy'

// ───────────────────────── answer values per pill type

export type SpeakValue = { score: number; marks: { word: string; ok: boolean }[]; heard: string } | 'skipped' | null
export type MatchValue = { matched: number[]; mistakes: number }
export type Value = number | string | number[] | MatchValue | SpeakValue | null

export function emptyValue(p: Pill): Value {
  switch (p.type) {
    case 'mc':
      return null
    case 'gap':
    case 'listen':
      return ''
    case 'order':
      return []
    case 'match':
      return { matched: [], mistakes: 0 }
    default:
      return null
  }
}

/** Order-the-words chips: answer words + distractors, shuffled per pill. */
export function orderChips(p: Pill<'order'>) {
  const c = p.content
  return shuffle([...sentenceWords(c.answer), ...(c.distractors ?? [])], p.id)
}

/** Can the student press "Check" yet? */
export function isAnswered(p: Pill, v: Value) {
  switch (p.type) {
    case 'mc':
      return typeof v === 'number'
    case 'gap':
    case 'listen':
      return typeof v === 'string' && v.trim().length > 0
    case 'order':
      return Array.isArray(v) && v.length > 0
    case 'match':
      return (v as MatchValue).matched.length === (p.content as PillContent['match']).pairs.length
    case 'speak':
      return v !== null
    default:
      return true
  }
}

export type Grade = { correct: boolean; scored: boolean; correctText: string; explain?: string }

export function grade(p: Pill, v: Value): Grade {
  switch (p.type) {
    case 'mc': {
      const c = p.content as PillContent['mc']
      return { correct: v === c.answer, scored: true, correctText: c.options[c.answer], explain: c.explain }
    }
    case 'gap': {
      const c = p.content as PillContent['gap']
      const ok = [c.answer, ...(c.alternatives ?? [])].some((a) => sameText(a, v as string))
      return { correct: ok, scored: true, correctText: `${c.before} ${c.answer} ${c.after}`.replace(/\s+/g, ' ').trim(), explain: c.explain }
    }
    case 'order': {
      const c = p.content as PillContent['order']
      const chips = orderChips(p as Pill<'order'>)
      const built = (v as number[]).map((i) => chips[i]).join(' ')
      return { correct: sameText(built, c.answer), scored: true, correctText: c.answer, explain: c.explain }
    }
    case 'match': {
      const m = v as MatchValue
      return { correct: m.mistakes < 2, scored: true, correctText: 'All pairs matched', explain: m.mistakes ? `${m.mistakes} wrong ${m.mistakes === 1 ? 'try' : 'tries'}.` : undefined }
    }
    case 'listen': {
      const c = p.content as PillContent['listen']
      return { correct: sameText(c.text, v as string), scored: true, correctText: c.text, explain: c.explain }
    }
    case 'speak': {
      const c = p.content as PillContent['speak']
      if (v === 'skipped' || v === null) return { correct: true, scored: false, correctText: c.sentence }
      return { correct: (v as Exclude<SpeakValue, 'skipped' | null>).score >= 70, scored: true, correctText: c.sentence }
    }
    default:
      return { correct: true, scored: false, correctText: '' }
  }
}

// ───────────────────────── shared bits

const chunky = 'transition-transform active:translate-y-[4px] active:shadow-none'

function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 px-3.5 py-2.5 rounded-[16px_16px_16px_4px] bg-surface border-2 border-line font-semibold">{children}</div>
  )
}

function AudioButtons({ text, big }: { text: string; big?: boolean }) {
  if (big)
    return (
      <div className="flex gap-4 justify-center items-end py-2.5">
        <button onClick={() => say(text)} aria-label="Play" className={`w-[120px] h-[120px] rounded-[32px] bg-indigo text-white shadow-[0_7px_0_var(--indigo-dk)] grid place-items-center cursor-pointer ${chunky}`}>
          <SpeakerHigh weight="fill" size={56} />
        </button>
        <button onClick={() => say(text, true)} aria-label="Play slowly" className={`w-[76px] h-[76px] rounded-[24px] border-2 border-line bg-surface text-indigo shadow-[0_5px_0_var(--line)] grid place-items-center cursor-pointer ${chunky}`}>
          <Snail weight="fill" size={34} />
        </button>
      </div>
    )
  return (
    <div className="flex gap-2.5">
      <button onClick={() => say(text)} className={`flex-1 min-h-14 rounded-2xl bg-indigo text-white font-head font-black shadow-[0_5px_0_var(--indigo-dk)] flex items-center justify-center gap-2 cursor-pointer ${chunky}`}>
        <SpeakerHigh weight="fill" size={22} /> Play
      </button>
      <button onClick={() => say(text, true)} className={`flex-1 min-h-14 rounded-2xl border-2 border-line bg-surface text-indigo-ink font-head font-black shadow-[0_5px_0_var(--line)] flex items-center justify-center gap-2 cursor-pointer ${chunky}`}>
        <Snail weight="fill" size={22} /> Slow
      </button>
    </div>
  )
}

type ViewProps<T extends Pill['type']> = {
  pill: Pill<T>
  value: Value
  onChange: (v: Value) => void
  locked: boolean
  buddy: BuddyKind
  /** Teacher's editor preview: no auto-focus, no auto-play. */
  preview?: boolean
}

// ───────────────────────── views

export function InfoView({ pill, buddy }: ViewProps<'info'>) {
  const c = pill.content
  return (
    <>
      <div className="flex items-end gap-2.5">
        <Buddy kind={buddy} size={72} />
        <Bubble>New rule! Read it, hear it, then go.</Bubble>
      </div>
      <div className="p-[22px] rounded-[24px] bg-surface border-2 border-line shadow-[0_5px_0_var(--line)] flex flex-col gap-3.5">
        <div className="font-head font-black text-[28px] leading-[1.1]">{c.title}</div>
        <p className="m-0 text-muted text-base leading-normal text-pretty">{c.body}</p>
        {c.example && (
          <>
            <div className="p-4 rounded-2xl bg-indigo-soft text-indigo-ink font-head font-extrabold text-xl leading-snug">{c.example}</div>
            <AudioButtons text={c.example} />
          </>
        )}
      </div>
    </>
  )
}

export function McView({ pill, value, onChange, locked }: ViewProps<'mc'>) {
  const c = pill.content
  return (
    <>
      <div className="font-head font-extrabold text-2xl leading-snug text-pretty">{c.prompt}</div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3" role="radiogroup">
        {c.options.map((o, i) => {
          const picked = value === i
          const right = locked && i === c.answer
          const wrong = locked && picked && i !== c.answer
          const border = right ? 'var(--ok)' : wrong ? 'var(--err)' : picked ? 'var(--indigo)' : 'var(--line)'
          const bg = right ? 'var(--ok-soft)' : wrong ? 'var(--err-soft)' : picked ? 'var(--indigo-soft)' : 'var(--surface)'
          return (
            <button
              key={i}
              role="radio"
              aria-checked={picked}
              disabled={locked}
              onClick={() => onChange(i)}
              className={`min-h-16 px-3.5 py-2.5 rounded-[18px] border-2 flex items-center gap-3.5 text-left font-head font-extrabold text-lg cursor-pointer disabled:cursor-default ${locked ? '' : chunky}`}
              style={{ borderColor: border, background: bg, boxShadow: `0 4px 0 ${border}` }}
            >
              <span className="w-9 h-9 shrink-0 rounded-[11px] text-white grid place-items-center font-black" style={{ background: picked || right ? border : 'var(--muted)' }}>
                {'ABCDEF'[i]}
              </span>
              {o}
            </button>
          )
        })}
      </div>
    </>
  )
}

export function GapView({ pill, value, onChange, locked, preview }: ViewProps<'gap'>) {
  const c = pill.content
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!preview) ref.current?.focus()
  }, [pill.id, preview])
  return (
    <>
      <div className="p-[22px] rounded-[24px] bg-surface border-2 border-line font-head font-extrabold text-2xl leading-[2] flex flex-wrap items-center gap-2">
        {c.before && <span>{c.before}</span>}
        <input
          ref={ref}
          aria-label="Your answer"
          value={value as string}
          disabled={locked}
          onChange={(e) => onChange(e.target.value)}
          placeholder="type…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="w-[160px] max-w-full h-[52px] px-3 rounded-[12px_12px_4px_4px] border-b-4 border-indigo bg-surface-2 font-head font-black text-[22px] text-indigo-ink outline-none text-center"
        />
        {c.after && <span>{c.after}</span>}
      </div>
      {c.hint && (
        <div className="flex gap-2 items-center text-muted font-semibold">
          <Lightbulb weight="fill" size={20} className="text-warn" /> Hint: <b className="text-ink">{c.hint}</b>
        </div>
      )}
    </>
  )
}

export function OrderView({ pill, value, onChange, locked, buddy }: ViewProps<'order'>) {
  const chips = useMemo(() => orderChips(pill), [pill])
  const built = value as number[]
  return (
    <>
      <div className="flex items-end gap-2.5">
        <Buddy kind={buddy} size={64} />
        <Bubble>
          <span className="font-head font-extrabold text-[17px]">“{pill.content.prompt}”</span>
        </Bubble>
      </div>
      <div className="min-h-[132px] py-2.5 flex flex-wrap gap-2 content-start bg-[repeating-linear-gradient(to_bottom,transparent_0_62px,var(--line)_62px_64px)]">
        {built.map((i, k) => (
          <motion.button
            key={i}
            layoutId={`chip-${pill.id}-${i}`}
            disabled={locked}
            onClick={() => onChange(built.filter((_, x) => x !== k))}
            className="h-[52px] px-4 rounded-[14px] border-2 border-line bg-surface shadow-[0_4px_0_var(--line)] font-head font-extrabold text-lg cursor-pointer"
          >
            {chips[i]}
          </motion.button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {chips.map((w, i) => {
          const used = built.includes(i)
          return (
            <div key={i} className="h-[52px] rounded-[14px] bg-surface-2">
              {!used && (
                <motion.button
                  layoutId={`chip-${pill.id}-${i}`}
                  disabled={locked}
                  onClick={() => onChange([...built, i])}
                  className="h-[52px] px-4 rounded-[14px] border-2 border-line bg-surface shadow-[0_4px_0_var(--line)] font-head font-extrabold text-lg cursor-pointer"
                >
                  {w}
                </motion.button>
              )}
              {used && <span className="block h-[52px] px-4 font-head font-extrabold text-lg text-transparent select-none">{w}</span>}
            </div>
          )
        })}
      </div>
    </>
  )
}

export function MatchView({ pill, value, onChange, locked }: ViewProps<'match'>) {
  const pairs = pill.content.pairs
  const m = value as MatchValue
  const rightOrder = useMemo(() => shuffle(pairs.map((_, i) => i), pill.id + 'r'), [pairs, pill.id])
  const [sel, setSel] = useState<{ side: 'l' | 'r'; i: number } | null>(null)
  const [wrong, setWrong] = useState<{ l: number; r: number } | null>(null)

  function tap(side: 'l' | 'r', i: number) {
    if (locked || m.matched.includes(i)) return
    if (!sel || sel.side === side) return setSel({ side, i })
    if (sel.i === i) {
      onChange({ ...m, matched: [...m.matched, i] })
      setSel(null)
    } else {
      const w = side === 'l' ? { l: i, r: sel.i } : { l: sel.i, r: i }
      setWrong(w)
      onChange({ ...m, mistakes: m.mistakes + 1 })
      setSel(null)
      setTimeout(() => setWrong(null), 500)
    }
  }

  const tile = (side: 'l' | 'r', i: number, label: string) => {
    const done = m.matched.includes(i)
    const picked = sel?.side === side && sel.i === i
    const bad = wrong && (side === 'l' ? wrong.l : wrong.r) === i
    const border = done ? 'var(--ok)' : bad ? 'var(--err)' : picked ? 'var(--indigo)' : 'var(--line)'
    const bg = done ? 'var(--ok-soft)' : bad ? 'var(--err-soft)' : picked ? 'var(--indigo-soft)' : 'var(--surface)'
    return (
      <motion.button
        key={side + i}
        onClick={() => tap(side, i)}
        disabled={done || locked}
        animate={bad ? { x: [0, -6, 6, -4, 4, 0] } : done ? { scale: [1, 1.06, 1] } : {}}
        transition={{ duration: 0.35 }}
        className="min-h-16 p-2 rounded-[18px] border-2 font-head font-extrabold text-[17px] cursor-pointer disabled:cursor-default"
        style={{ borderColor: border, background: bg, boxShadow: `0 4px 0 ${border}`, color: done ? 'var(--ok-ink)' : 'var(--ink)' }}
      >
        {label}
      </motion.button>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-3">{pairs.map((p, i) => tile('l', i, p[0]))}</div>
        <div className="flex flex-col gap-3">{rightOrder.map((i) => tile('r', i, pairs[i][1]))}</div>
      </div>
      <div className="flex gap-2 items-center text-muted font-semibold">
        <CheckCircle weight="fill" size={20} className="text-ok" /> {m.matched.length} of {pairs.length} matched
      </div>
    </>
  )
}

export function ListenView({ pill, value, onChange, locked, preview }: ViewProps<'listen'>) {
  const text = pill.content.text
  useEffect(() => {
    if (preview) return
    const t = setTimeout(() => say(text), 350)
    return () => clearTimeout(t)
  }, [text, preview])
  return (
    <>
      <AudioButtons text={text} big />
      <textarea
        aria-label="What you heard"
        value={value as string}
        disabled={locked}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Type in English…"
        autoCapitalize="off"
        spellCheck={false}
        className="min-h-[130px] p-4 rounded-[20px] border-2 border-line bg-surface font-semibold text-[19px] leading-snug resize-none outline-none focus:border-indigo"
      />
    </>
  )
}

export function SpeakView({ pill, value, onChange, locked, buddy }: ViewProps<'speak'>) {
  const sentence = pill.content.sentence
  const [state, setState] = useState<'idle' | 'listening' | 'error'>('idle')
  const [err, setErr] = useState('')
  const stopRef = useRef<() => void>(() => {})
  const v = value as SpeakValue
  const done = v && v !== 'skipped' ? v : null
  const supported = canListen()

  async function mic() {
    if (state === 'listening') return stopRef.current()
    setErr('')
    setState('listening')
    const { result, stop } = listenOnce()
    stopRef.current = stop
    try {
      const heard = await result
      if (!heard.length) {
        setState('error')
        setErr("I didn't hear anything. Tap the mic and read the sentence.")
        return
      }
      // pick the alternative that matches best
      const best = heard.map((h) => ({ h, ...compareSpeech(sentence, h) })).sort((a, b) => b.score - a.score)[0]
      setState('idle')
      onChange({ score: best.score, marks: best.marks, heard: best.h })
    } catch (e) {
      setState('error')
      const m = (e as Error).message
      setErr(m === 'not-allowed' || m === 'service-not-allowed' ? 'Microphone blocked. Allow it in the browser, or skip this one.' : "Couldn't hear you. Try again or skip.")
    }
  }

  const mood: BuddyMood = state === 'listening' ? 'listening' : done ? (done.score >= 70 ? 'cheer' : 'oops') : 'happy'

  return (
    <>
      <div className="flex items-end gap-2.5">
        <Buddy kind={buddy} mood={mood} size={72} />
        <button
          onClick={() => say(sentence)}
          className="mb-4 min-h-11 px-3.5 rounded-[14px] border-2 border-line bg-surface text-indigo-ink font-head font-extrabold text-[15px] flex gap-1.5 items-center cursor-pointer"
        >
          <SpeakerHigh weight="fill" /> Hear it first
        </button>
      </div>
      <div className="p-5 rounded-[24px] bg-surface border-2 border-line font-head font-black text-[28px] leading-snug flex flex-wrap gap-x-2.5">
        {(done ? done.marks : sentenceWords(sentence).map((word) => ({ word, ok: null as boolean | null }))).map((w, i) => (
          <span
            key={i}
            style={{
              color: w.ok === null ? 'var(--ink)' : w.ok ? 'var(--ok)' : 'var(--err)',
              textDecoration: w.ok === false ? 'underline wavy' : 'none',
              textUnderlineOffset: 6,
            }}
          >
            {w.word}
          </span>
        ))}
      </div>

      {done && (
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-4">
          <div
            className="w-24 h-24 shrink-0 rounded-full grid place-items-center"
            style={{ background: `conic-gradient(${done.score >= 70 ? 'var(--ok)' : 'var(--warn)'} 0 ${done.score}%, var(--surface-2) ${done.score}% 100%)` }}
          >
            <div className="w-[76px] h-[76px] rounded-full bg-bg grid place-items-center font-head font-black text-[30px]">{done.score}</div>
          </div>
          <div>
            <div className="font-head font-black text-lg">{done.score >= 90 ? 'Great pronunciation!' : done.score >= 70 ? 'Nice, almost perfect!' : 'Keep practising'}</div>
            <div className="text-muted text-[15px]">
              {done.marks.some((m) => !m.ok)
                ? `Watch out for: ${done.marks.filter((m) => !m.ok).map((m) => `“${m.word}”`).join(', ')}`
                : 'Every word came through clearly.'}
            </div>
          </div>
        </motion.div>
      )}

      {!locked && (
        <div className="flex flex-col items-center gap-3 pt-2">
          {supported ? (
            <>
              <motion.button
                onClick={mic}
                aria-label={state === 'listening' ? 'Stop recording' : 'Start recording'}
                animate={state === 'listening' ? { boxShadow: ['0 0 0 0 rgba(235,90,38,.45)', '0 0 0 28px rgba(235,90,38,0)'] } : {}}
                transition={state === 'listening' ? { duration: 1.2, repeat: Infinity } : {}}
                className="w-[108px] h-[108px] rounded-full bg-primary text-white shadow-[0_6px_0_var(--primary-dk)] grid place-items-center cursor-pointer"
              >
                {state === 'listening' ? <Stop weight="fill" size={46} /> : <Microphone weight="fill" size={46} />}
              </motion.button>
              <div className="font-head font-extrabold text-[15px] text-muted text-center">
                {state === 'listening' ? 'Listening… read the sentence' : err || (done ? 'Tap to try again' : 'Tap and read the sentence')}
              </div>
            </>
          ) : (
            <div className="text-center text-muted font-semibold">Your browser can't listen (try Chrome, Edge or Safari). This pill won't count.</div>
          )}
          {!done && (
            <button onClick={() => onChange('skipped')} className="text-muted font-head font-extrabold text-sm underline cursor-pointer">
              I can't speak right now
            </button>
          )}
        </div>
      )}
    </>
  )
}
