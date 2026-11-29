import { ArrowsLeftRight, BookOpenText, Ear, ListChecks, Microphone, Shuffle, Textbox, type Icon } from '@phosphor-icons/react'
import type { PillContent, PillType } from '../lib/pills'

export const PILL_META: Record<PillType, { label: string; icon: Icon; bg: string; fg: string }> = {
  info: { label: 'Info card', icon: BookOpenText, bg: 'var(--indigo-soft)', fg: 'var(--indigo)' },
  mc: { label: 'Multiple choice', icon: ListChecks, bg: 'var(--primary-soft)', fg: 'var(--primary)' },
  gap: { label: 'Fill the gap', icon: Textbox, bg: 'var(--warn-soft)', fg: 'var(--warn-dk)' },
  order: { label: 'Order the words', icon: Shuffle, bg: 'var(--teal-soft)', fg: 'var(--teal)' },
  match: { label: 'Match pairs', icon: ArrowsLeftRight, bg: 'var(--ok-soft)', fg: 'var(--ok)' },
  listen: { label: 'Listen and type', icon: Ear, bg: 'var(--indigo-soft)', fg: 'var(--indigo)' },
  speak: { label: 'Speak it', icon: Microphone, bg: 'var(--err-soft)', fg: 'var(--err)' },
}

export const PILL_ORDER: PillType[] = ['info', 'mc', 'gap', 'order', 'match', 'listen', 'speak']

export function PillIcon({ type, size = 40 }: { type: PillType; size?: number }) {
  const m = PILL_META[type]
  const I = m.icon
  return (
    <span className="shrink-0 rounded-xl grid place-items-center" style={{ width: size, height: size, background: m.bg, color: m.fg }}>
      <I weight="fill" size={size * 0.5} />
    </span>
  )
}

/** One-line summary of a pill for lists. */
export function pillSummary(type: PillType, c: unknown): string {
  const x = (c ?? {}) as Record<string, unknown>
  switch (type) {
    case 'info':
      return String(x.title ?? '')
    case 'mc':
      return String(x.prompt ?? '')
    case 'gap': {
      const g = x as Partial<PillContent['gap']>
      return `${g.before ?? ''} ___ ${g.after ?? ''}`.trim()
    }
    case 'order':
      return String(x.answer ?? '')
    case 'match':
      return ((x.pairs as string[][]) ?? []).map((p) => p[0]).join(' · ')
    case 'listen':
      return String(x.text ?? '')
    case 'speak':
      return String(x.sentence ?? '')
  }
}

/** Blank content for a new pill of this type. */
export function blankPill(type: PillType): PillContent[PillType] {
  switch (type) {
    case 'info':
      return { title: '', body: '', example: '' }
    case 'mc':
      return { prompt: '', options: ['', '', '', ''], answer: 0, explain: '' }
    case 'gap':
      return { before: '', after: '', answer: '', hint: '', explain: '' }
    case 'order':
      return { prompt: '', answer: '', distractors: [], explain: '' }
    case 'match':
      return { pairs: [['', ''], ['', ''], ['', ''], ['', '']] }
    case 'listen':
      return { text: '', explain: '' }
    case 'speak':
      return { sentence: '' }
  }
}
