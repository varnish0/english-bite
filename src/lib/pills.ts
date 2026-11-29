/**
 * Pill = one tiny exercise. `content` is stored as JSON in the `pills` table.
 * These shapes are shared by the player, the lesson editor and the AI import,
 * so keep them stable.
 */

export type PillType = 'info' | 'mc' | 'gap' | 'order' | 'match' | 'listen' | 'speak'

export type InfoPill = { title: string; body: string; example?: string }
export type McPill = { prompt: string; options: string[]; answer: number; explain?: string }
export type GapPill = { before: string; after: string; answer: string; alternatives?: string[]; hint?: string; explain?: string }
export type OrderPill = { prompt: string; answer: string; distractors?: string[]; explain?: string }
export type MatchPill = { pairs: [string, string][] }
export type ListenPill = { text: string; explain?: string }
export type SpeakPill = { sentence: string }

export type PillContent = {
  info: InfoPill
  mc: McPill
  gap: GapPill
  order: OrderPill
  match: MatchPill
  listen: ListenPill
  speak: SpeakPill
}

export type Pill<T extends PillType = PillType> = {
  id: string
  position: number
  type: T
  content: PillContent[T]
}

export const PILL_LABELS: Record<PillType, { label: string; step: string }> = {
  info: { label: 'Info card', step: 'New rule' },
  mc: { label: 'Multiple choice', step: 'Choose the right answer' },
  gap: { label: 'Fill the gap', step: 'Fill the gap' },
  order: { label: 'Order the words', step: 'Build the sentence' },
  match: { label: 'Match pairs', step: 'Match the pairs' },
  listen: { label: 'Listen and type', step: 'Type what you hear' },
  speak: { label: 'Speak it', step: 'Say it out loud' },
}

/** Lower-case, unify apostrophes, drop punctuation and extra spaces. */
export function norm(s: string) {
  return (s || '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Expand common contractions so "I have" and "I've" both count. */
export function expand(s: string) {
  return norm(s)
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/n't\b/g, ' not')
    .replace(/'re\b/g, ' are')
    .replace(/'ve\b/g, ' have')
    .replace(/'ll\b/g, ' will')
    .replace(/'m\b/g, ' am')
    .replace(/'d\b/g, ' would')
    .replace(/\s+/g, ' ')
    .trim()
}

export const sameText = (a: string, b: string) => expand(a) === expand(b)

/** Words of a sentence as shown on chips (keeps punctuation-free original casing). */
export function sentenceWords(s: string) {
  return s.replace(/[.!?,;:]+$/g, '').split(/\s+/).filter(Boolean)
}

/** Deterministic shuffle so a pill looks the same if the student comes back. */
export function shuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
    const j = h % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Word-by-word comparison for "Speak it". Returns which target words were heard. */
export function compareSpeech(target: string, heard: string) {
  const want = sentenceWords(target)
  const got = expand(heard).split(' ')
  const pool = [...got]
  const marks = want.map((w) => {
    const parts = expand(w).split(' ')
    const ok = parts.every((p) => {
      const i = pool.indexOf(p)
      if (i < 0) return false
      pool.splice(i, 1)
      return true
    })
    return { word: w, ok }
  })
  const score = Math.round((marks.filter((m) => m.ok).length / Math.max(1, marks.length)) * 100)
  return { marks, score }
}

/** Is this pill scored? Info cards are not. */
export const isScored = (t: PillType) => t !== 'info'

// ───────────────────────── validation (editor + AI import)

const str = (v: unknown) => typeof v === 'string' && v.trim().length > 0

export function validatePill(type: string, c: unknown): string[] {
  const e: string[] = []
  const o = (c ?? {}) as Record<string, unknown>
  switch (type) {
    case 'info':
      if (!str(o.title)) e.push('Info card needs a title')
      if (!str(o.body)) e.push('Info card needs a body text')
      break
    case 'mc': {
      const opts = o.options as unknown[]
      if (!str(o.prompt)) e.push('Multiple choice needs a prompt')
      if (!Array.isArray(opts) || opts.length < 2 || opts.length > 6 || !opts.every(str)) e.push('Multiple choice needs 2–6 options')
      else if (typeof o.answer !== 'number' || o.answer < 0 || o.answer >= opts.length) e.push('Multiple choice "answer" must be the index of the right option (0 = first)')
      break
    }
    case 'gap':
      if (typeof o.before !== 'string' || typeof o.after !== 'string') e.push('Fill the gap needs "before" and "after" text')
      if (!str(o.answer)) e.push('Fill the gap needs an answer')
      break
    case 'order':
      if (!str(o.prompt)) e.push('Order the words needs a prompt (e.g. the sentence in Spanish)')
      if (!str(o.answer) || sentenceWords(o.answer as string).length < 2) e.push('Order the words needs an answer sentence with 2+ words')
      break
    case 'match': {
      const p = o.pairs as unknown[]
      if (!Array.isArray(p) || p.length < 2 || p.length > 6 || !p.every((x) => Array.isArray(x) && x.length === 2 && str(x[0]) && str(x[1])))
        e.push('Match pairs needs 2–6 pairs like ["borrow", "pedir prestado"]')
      break
    }
    case 'listen':
      if (!str(o.text)) e.push('Listen and type needs the text to read aloud')
      break
    case 'speak':
      if (!str(o.sentence)) e.push('Speak it needs a sentence')
      break
    default:
      e.push(`Unknown pill type "${type}"`)
  }
  return e
}
