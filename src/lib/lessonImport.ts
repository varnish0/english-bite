import { validatePill, type PillType } from './pills'

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

/** Prompt the teacher pastes into any AI (Claude, ChatGPT, Gemini…). */
export const AI_PROMPT = `You write short English lessons for Spanish-speaking students (16+) in "English Bite", an app of tiny 30–60 second exercises called pills.

Create ONE lesson about: [TOPIC — e.g. "used to" for B1]
Level: [A1 | A2 | B1 | B2 | C1 | C2]

Reply with ONLY valid JSON (no comments, no extra text) in exactly this shape:

{
  "title": "Short lesson title",
  "level": "B1",
  "topic": "Grammar",
  "pills": [ …6 to 10 pills… ]
}

Each pill is { "type": "...", "content": { ... } }. Allowed types and their content:

1. "info" — teach one rule or word (start the lesson with 1–2 of these)
   { "title": "used to + infinitive", "body": "One or two short sentences explaining the rule.", "example": "I used to play the piano." }
2. "mc" — multiple choice, "answer" is the index of the right option (0 = first)
   { "prompt": "She ___ live in Madrid.", "options": ["use to", "used to", "uses to"], "answer": 1, "explain": "Short reason." }
3. "gap" — fill the gap: the sentence is "before" + [answer] + "after"
   { "before": "Did you", "after": "play football?", "answer": "use to", "alternatives": [], "hint": "use", "explain": "Short reason." }
4. "order" — build the sentence from shuffled words; "prompt" is the sentence in Spanish
   { "prompt": "Antes vivía en Londres.", "answer": "I used to live in London.", "distractors": ["was"], "explain": "Short reason." }
5. "match" — 3 to 6 pairs of English word ↔ Spanish translation
   { "pairs": [["borrow", "pedir prestado"], ["lend", "prestar"], ["learn", "aprender"]] }
6. "listen" — the app reads the text aloud and the student types it
   { "text": "We used to go camping every summer." }
7. "speak" — the student reads the sentence out loud
   { "sentence": "I used to be really shy." }

Rules:
- Use every type at least once if it fits the topic; mix them, never two "info" pills in a row after the start.
- Keep sentences short, natural and correct British or American English, right for the level.
- Explanations ("body", "explain") can be in simple English or Spanish.
- Output JSON only.`

export const EXAMPLE_JSON = `{
  "title": "Used to",
  "level": "B1",
  "topic": "Grammar",
  "pills": [
    { "type": "info", "content": { "title": "used to + infinitive", "body": "Use it for past habits or states that are not true now.", "example": "I used to play the piano." } },
    { "type": "mc", "content": { "prompt": "She ___ live in Madrid, but now she lives in Lisbon.", "options": ["use to", "used to", "uses to"], "answer": 1, "explain": "Affirmative: used to." } },
    { "type": "gap", "content": { "before": "Did you", "after": "play football?", "answer": "use to", "hint": "use", "explain": "Questions use 'did … use to'." } },
    { "type": "order", "content": { "prompt": "Antes vivía en Londres.", "answer": "I used to live in London.", "distractors": ["was"] } },
    { "type": "match", "content": { "pairs": [["habit", "costumbre"], ["childhood", "infancia"], ["shy", "tímido"]] } },
    { "type": "listen", "content": { "text": "We used to go camping every summer." } },
    { "type": "speak", "content": { "sentence": "I used to be really shy." } }
  ]
}`

export type ImportedLesson = {
  title: string
  level: string
  topic: string
  pills: { type: PillType; content: unknown; errors: string[] }[]
}

/** Parse what the AI returned. Tolerates ```json fences and extra text around the JSON. */
export function parseLesson(raw: string): { lesson?: ImportedLesson; error?: string } {
  const text = raw.trim()
  if (!text) return {}
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return { error: "That doesn't look like JSON. It should start with { and end with }." }
  let data: Record<string, unknown>
  try {
    data = JSON.parse(text.slice(start, end + 1))
  } catch (e) {
    return { error: `The JSON has a typo: ${(e as Error).message}. Ask the AI to "return only valid JSON".` }
  }
  if (typeof data.title !== 'string' || !data.title.trim()) return { error: 'The lesson needs a "title".' }
  if (!Array.isArray(data.pills) || data.pills.length === 0) return { error: 'The lesson needs a "pills" list.' }
  if (data.pills.length > 30) return { error: 'Up to 30 pills per lesson.' }
  const level = String(data.level ?? 'B1').toUpperCase()
  const pills = data.pills.map((p: Record<string, unknown>) => {
    const type = String(p?.type ?? '') as PillType
    // accept both { type, content: {...} } and flat { type, ...fields }
    const content = p?.content && typeof p.content === 'object' ? p.content : Object.fromEntries(Object.entries(p ?? {}).filter(([k]) => k !== 'type'))
    return { type, content, errors: validatePill(type, content) }
  })
  return {
    lesson: {
      title: data.title.trim().slice(0, 120),
      level: (LEVELS as readonly string[]).includes(level) ? level : 'B1',
      topic: typeof data.topic === 'string' ? data.topic.trim().slice(0, 60) : '',
      pills,
    },
  }
}
