import type { ReactNode } from 'react'
import { ArrowsLeftRight, Check, Info, Plus, Trash } from '@phosphor-icons/react'
import type { PillContent, PillType } from '../../lib/pills'

type Props<T extends PillType> = { value: PillContent[T]; onChange: (v: PillContent[T]) => void }

const input =
  'w-full min-h-12 px-3.5 rounded-[14px] border-2 border-line bg-surface font-medium text-base outline-none focus:border-indigo'

function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 font-head font-extrabold text-sm">
      {label}
      {children}
      {help && <span className="font-body font-medium text-[13px] text-muted flex gap-1.5 items-start"><Info weight="bold" className="mt-0.5 shrink-0" />{help}</span>}
    </label>
  )
}

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

export function InfoForm({ value: v, onChange }: Props<'info'>) {
  return (
    <>
      <Field label="Word or rule">
        <input className={input} value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} placeholder="have / has + past participle" />
      </Field>
      <Field label="Explanation">
        <textarea className={`${input} py-3 min-h-28 resize-y`} value={v.body} onChange={(e) => onChange({ ...v, body: e.target.value })} />
      </Field>
      <Field label="Example sentence" help="Students can listen to it (normal and slow).">
        <input className={input} value={v.example ?? ''} onChange={(e) => onChange({ ...v, example: e.target.value })} />
      </Field>
    </>
  )
}

export function McForm({ value: v, onChange }: Props<'mc'>) {
  const setOpt = (i: number, s: string) => onChange({ ...v, options: v.options.map((o, k) => (k === i ? s : o)) })
  return (
    <>
      <Field label="Question">
        <input className={input} value={v.prompt} onChange={(e) => onChange({ ...v, prompt: e.target.value })} placeholder="She ___ her keys, so she can't get in." />
      </Field>
      <div className="flex flex-col gap-2">
        <div className="font-head font-extrabold text-sm">Options · tap the circle to mark the correct one</div>
        {v.options.map((o, i) => (
          <div key={i} className="flex gap-2 items-center">
            <button
              type="button"
              onClick={() => onChange({ ...v, answer: i })}
              aria-label={`Mark option ${i + 1} as correct`}
              aria-pressed={v.answer === i}
              className={`w-10 h-10 shrink-0 rounded-full border-2 grid place-items-center cursor-pointer ${v.answer === i ? 'bg-ok border-ok text-white' : 'border-line text-transparent hover:text-muted'}`}
            >
              <Check weight="bold" />
            </button>
            <input className={input} value={o} onChange={(e) => setOpt(i, e.target.value)} placeholder={`Option ${'ABCDEF'[i]}`} />
            {v.options.length > 2 && (
              <button
                type="button"
                aria-label="Remove option"
                onClick={() => onChange({ ...v, options: v.options.filter((_, k) => k !== i), answer: v.answer > i ? v.answer - 1 : v.answer === i ? 0 : v.answer })}
                className="w-10 h-10 shrink-0 grid place-items-center rounded-xl text-muted hover:bg-surface-2 cursor-pointer"
              >
                <Trash weight="bold" />
              </button>
            )}
          </div>
        ))}
        {v.options.length < 6 && (
          <button type="button" onClick={() => onChange({ ...v, options: [...v.options, ''] })} className="self-start text-indigo-ink font-head font-extrabold text-sm flex gap-1 items-center cursor-pointer">
            <Plus weight="bold" /> Add option
          </button>
        )}
      </div>
      <ExplainField value={v.explain} onChange={(explain) => onChange({ ...v, explain })} />
    </>
  )
}

export function GapForm({ value: v, onChange }: Props<'gap'>) {
  const sentence = `${v.before}${v.before || v.after ? ' ___ ' : ''}${v.after}`.trim()
  return (
    <>
      <Field label="Sentence · use ___ for the gap">
        <input
          className={input}
          defaultValue={sentence || ''}
          placeholder="Have you ever ___ sushi?"
          onChange={(e) => {
            const [before, ...rest] = e.target.value.split(/_{2,}/)
            onChange({ ...v, before: before.trim(), after: rest.join(' ').trim() })
          }}
        />
      </Field>
      <Field label="Correct answer">
        <input className={input} value={v.answer} onChange={(e) => onChange({ ...v, answer: e.target.value })} placeholder="eaten" />
      </Field>
      <Field label="Also accept (optional)" help="Other correct answers, separated by commas.">
        <input className={input} defaultValue={(v.alternatives ?? []).join(', ')} onChange={(e) => onChange({ ...v, alternatives: list(e.target.value) })} />
      </Field>
      <Field label="Hint (optional)">
        <input className={input} value={v.hint ?? ''} onChange={(e) => onChange({ ...v, hint: e.target.value })} placeholder="eat" />
      </Field>
      <ExplainField value={v.explain} onChange={(explain) => onChange({ ...v, explain })} />
    </>
  )
}

export function OrderForm({ value: v, onChange }: Props<'order'>) {
  return (
    <>
      <Field label="Prompt" help="What the student sees — e.g. the sentence in Spanish.">
        <input className={input} value={v.prompt} onChange={(e) => onChange({ ...v, prompt: e.target.value })} placeholder="Todavía no han llegado." />
      </Field>
      <Field label="Correct sentence" help="It's split into word chips and shuffled.">
        <input className={input} value={v.answer} onChange={(e) => onChange({ ...v, answer: e.target.value })} placeholder="They haven't arrived yet." />
      </Field>
      <Field label="Extra wrong words (optional)" help="Distractor chips, separated by commas.">
        <input className={input} defaultValue={(v.distractors ?? []).join(', ')} onChange={(e) => onChange({ ...v, distractors: list(e.target.value) })} placeholder="already" />
      </Field>
      <ExplainField value={v.explain} onChange={(explain) => onChange({ ...v, explain })} />
    </>
  )
}

export function MatchForm({ value: v, onChange }: Props<'match'>) {
  const set = (i: number, side: 0 | 1, s: string) =>
    onChange({ pairs: v.pairs.map((p, k) => (k === i ? ((side === 0 ? [s, p[1]] : [p[0], s]) as [string, string]) : p)) })
  return (
    <div className="flex flex-col gap-2">
      <div className="font-head font-extrabold text-sm">Pairs · word ↔ translation (2–6)</div>
      {v.pairs.map((p, i) => (
        <div key={i} className="flex gap-2 items-center">
          <input className={input} value={p[0]} onChange={(e) => set(i, 0, e.target.value)} placeholder="borrow" />
          <ArrowsLeftRight weight="bold" className="shrink-0 text-muted" />
          <input className={input} value={p[1]} onChange={(e) => set(i, 1, e.target.value)} placeholder="pedir prestado" />
          {v.pairs.length > 2 && (
            <button type="button" aria-label="Remove pair" onClick={() => onChange({ pairs: v.pairs.filter((_, k) => k !== i) })} className="w-10 h-10 shrink-0 grid place-items-center rounded-xl text-muted hover:bg-surface-2 cursor-pointer">
              <Trash weight="bold" />
            </button>
          )}
        </div>
      ))}
      {v.pairs.length < 6 && (
        <button type="button" onClick={() => onChange({ pairs: [...v.pairs, ['', '']] })} className="self-start text-indigo-ink font-head font-extrabold text-sm flex gap-1 items-center cursor-pointer">
          <Plus weight="bold" /> Add pair
        </button>
      )}
    </div>
  )
}

export function ListenForm({ value: v, onChange }: Props<'listen'>) {
  return (
    <>
      <Field label="Sentence read aloud" help="The student hears it and types it. Contractions (I've / I have) both count.">
        <input className={input} value={v.text} onChange={(e) => onChange({ ...v, text: e.target.value })} placeholder="I've already finished my homework." />
      </Field>
      <ExplainField value={v.explain} onChange={(explain) => onChange({ ...v, explain })} />
    </>
  )
}

export function SpeakForm({ value: v, onChange }: Props<'speak'>) {
  return (
    <Field label="Sentence to say out loud" help="Works in Chrome, Edge and Safari. In Firefox this pill is skipped without penalty.">
      <input className={input} value={v.sentence} onChange={(e) => onChange({ sentence: e.target.value })} placeholder="I've lived here since last summer." />
    </Field>
  )
}

function ExplainField({ value, onChange }: { value?: string; onChange: (s: string) => void }) {
  return (
    <Field label="Explanation after answering (optional)">
      <input className={input} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="Why this is the right answer" />
    </Field>
  )
}
