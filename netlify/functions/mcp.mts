/**
 * English Bite MCP server (Streamable HTTP, stateless JSON responses).
 *
 * Lets the teacher use Claude to create/edit lessons, assign homework and read
 * class progress. Auth: the teacher's personal token, either in the URL
 * (https://…/mcp/eb_xxx — for Claude custom connectors) or as
 * "Authorization: Bearer eb_xxx". The token is checked inside the database by
 * the mcp_* functions; this server only uses the public Supabase key.
 */
import type { Config, Context } from '@netlify/functions'
import { validatePill, type PillType } from '../../src/lib/pills.ts'

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
const SERVER_INFO = { name: 'english-bite', title: 'English Bite', version: '1.0.0' }

const env = (k: string) => (globalThis as { Netlify?: { env: { get(k: string): string | undefined } } }).Netlify?.env.get(k) ?? process.env[k]

// ───────────────────────── lesson format shown to Claude

const PILL_FORMAT = `Each pill is { "type": ..., "content": {...} }. Types:
- "info": { "title", "body", "example"? } — teach one rule/word; start lessons with 1–2.
- "mc": { "prompt", "options": [2–6 strings], "answer": index of the right option (0 = first), "explain"? }
- "gap": { "before", "after", "answer", "alternatives"?: [], "hint"?, "explain"? } — sentence is before + [answer] + after.
- "order": { "prompt" (e.g. the sentence in Spanish), "answer" (correct English sentence), "distractors"?: [extra wrong words], "explain"? }
- "match": { "pairs": [["english", "spanish"], …] } — 2–6 pairs.
- "listen": { "text", "explain"? } — the app reads it aloud, the student types it.
- "speak": { "sentence" } — the student reads it aloud (speech recognition).
Students are Spanish speakers aged 16+. Keep pills short (30–60 s each), 6–10 pills per lesson, mix types.`

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const pillsSchema = {
  type: 'array',
  minItems: 1,
  maxItems: 30,
  items: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: ['info', 'mc', 'gap', 'order', 'match', 'listen', 'speak'] },
      content: { type: 'object' },
    },
    required: ['type', 'content'],
  },
}

const TOOLS = [
  {
    name: 'list_classes',
    title: 'List classes',
    description: "List the teacher's classes with their id, invitation code, number of students and open homework.",
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'list_lessons',
    title: 'List lessons',
    description: "List the teacher's lessons (id, title, level, topic, status draft/published, number of pills).",
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_lesson',
    title: 'Get lesson',
    description: 'Get one lesson with all its pills (ids, types and content). Call this before update_lesson.',
    inputSchema: { type: 'object', properties: { lesson_id: { type: 'string' } }, required: ['lesson_id'] },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'create_lesson',
    title: 'Create lesson (as draft)',
    description: `Create a new lesson. It is saved as a DRAFT: the teacher reviews and publishes it in English Bite before students can see it.\n\n${PILL_FORMAT}`,
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', maxLength: 120 },
        level: { type: 'string', enum: LEVELS },
        topic: { type: 'string', description: 'e.g. Grammar, Vocabulary, Speaking', maxLength: 60 },
        pills: pillsSchema,
      },
      required: ['title', 'level', 'pills'],
    },
  },
  {
    name: 'update_lesson',
    title: 'Update lesson',
    description: `Replace a lesson's title, level, topic and full list of pills. Keep the "id" of pills you keep (from get_lesson) so students' answer history is preserved; pills you leave out are deleted. The lesson keeps its draft/published status.\n\n${PILL_FORMAT}`,
    inputSchema: {
      type: 'object',
      properties: {
        lesson_id: { type: 'string' },
        title: { type: 'string', maxLength: 120 },
        level: { type: 'string', enum: LEVELS },
        topic: { type: 'string', maxLength: 60 },
        pills: { ...pillsSchema, items: { ...pillsSchema.items, properties: { id: { type: 'string' }, ...pillsSchema.items.properties } } },
      },
      required: ['lesson_id', 'title', 'level', 'pills'],
    },
    annotations: { destructiveHint: true },
  },
  {
    name: 'create_assignment',
    title: 'Assign homework',
    description:
      'Assign a PUBLISHED lesson as homework to a class. due_date is a calendar day (YYYY-MM-DD, due at 23:59 Spain time). mode "completion" = just done/not done; "graded" = 0–100 score the teacher can adjust.',
    inputSchema: {
      type: 'object',
      properties: {
        class_id: { type: 'string' },
        lesson_id: { type: 'string' },
        due_date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
        mode: { type: 'string', enum: ['completion', 'graded'] },
      },
      required: ['class_id', 'lesson_id', 'due_date', 'mode'],
    },
  },
  {
    name: 'get_class_progress',
    title: 'Class progress',
    description: "A class's students (XP, streak, last active), each homework with who finished it and grades, and the most common mistakes.",
    inputSchema: { type: 'object', properties: { class_id: { type: 'string' } }, required: ['class_id'] },
    annotations: { readOnlyHint: true },
  },
]

// ───────────────────────── helpers

class ToolError extends Error {}

async function rpc(fn: string, args: Record<string, unknown>) {
  const url = env('VITE_SUPABASE_URL')
  const key = env('VITE_SUPABASE_PUBLISHABLE_KEY')
  if (!url || !key) throw new ToolError('Server is missing its Supabase settings.')
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ToolError((body as { message?: string })?.message ?? `Database error (${res.status})`)
  return body
}

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function needId(v: unknown, name: string) {
  if (typeof v !== 'string' || !uuidRe.test(v)) throw new ToolError(`"${name}" must be an id from list_classes / list_lessons.`)
  return v
}

function checkLesson(a: Record<string, unknown>) {
  if (typeof a.title !== 'string' || !a.title.trim()) throw new ToolError('"title" is required.')
  if (!LEVELS.includes(String(a.level))) throw new ToolError(`"level" must be one of ${LEVELS.join(', ')}.`)
  if (!Array.isArray(a.pills) || !a.pills.length) throw new ToolError('"pills" must be a non-empty list.')
  const problems: string[] = []
  const pills = a.pills.map((p: Record<string, unknown>, i: number) => {
    const type = String(p?.type ?? '') as PillType
    const content = p?.content ?? {}
    for (const e of validatePill(type, content)) problems.push(`Pill ${i + 1} (${type}): ${e}`)
    return { id: typeof p?.id === 'string' && uuidRe.test(p.id) ? p.id : null, type, content }
  })
  if (problems.length) throw new ToolError(`Fix these pills and try again:\n- ${problems.join('\n- ')}`)
  return pills
}

async function callTool(name: string, a: Record<string, unknown>, token: string, origin: string) {
  switch (name) {
    case 'list_classes':
      return rpc('mcp_list_classes', { p_token: token })
    case 'list_lessons':
      return rpc('mcp_list_lessons', { p_token: token })
    case 'get_lesson':
      return rpc('mcp_get_lesson', { p_token: token, p_lesson: needId(a.lesson_id, 'lesson_id') })
    case 'create_lesson': {
      const pills = checkLesson(a)
      const id = await rpc('mcp_save_lesson', {
        p_token: token, p_id: null, p_title: a.title, p_level: a.level, p_topic: a.topic ?? '',
        p_pills: pills.map(({ type, content }) => ({ type, content })),
      })
      return { lesson_id: id, status: 'draft', pills: pills.length, review_url: `${origin}/teacher/lessons/${id}`, note: 'Saved as a draft. The teacher must review and publish it before assigning it.' }
    }
    case 'update_lesson': {
      const id = needId(a.lesson_id, 'lesson_id')
      const pills = checkLesson(a)
      await rpc('mcp_save_lesson', { p_token: token, p_id: id, p_title: a.title, p_level: a.level, p_topic: a.topic ?? '', p_pills: pills })
      return { lesson_id: id, pills: pills.length, review_url: `${origin}/teacher/lessons/${id}` }
    }
    case 'create_assignment': {
      if (typeof a.due_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(a.due_date)) throw new ToolError('"due_date" must look like 2026-12-04.')
      if (a.mode !== 'completion' && a.mode !== 'graded') throw new ToolError('"mode" must be "completion" or "graded".')
      return rpc('mcp_create_assignment', {
        p_token: token, p_class: needId(a.class_id, 'class_id'), p_lesson: needId(a.lesson_id, 'lesson_id'), p_due: a.due_date, p_mode: a.mode,
      })
    }
    case 'get_class_progress':
      return rpc('mcp_class_progress', { p_token: token, p_class: needId(a.class_id, 'class_id') })
    default:
      throw new ToolError(`Unknown tool "${name}".`)
  }
}

type RpcMsg = { jsonrpc: '2.0'; id?: string | number | null; method?: string; params?: Record<string, unknown> }

const ok = (id: RpcMsg['id'], result: unknown) => ({ jsonrpc: '2.0', id, result })
const fail = (id: RpcMsg['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })

async function handle(msg: RpcMsg, token: string, origin: string) {
  const { id, method, params = {} } = msg
  switch (method) {
    case 'initialize': {
      const asked = String(params.protocolVersion ?? '')
      return ok(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions:
          'Tools for an English teacher using English Bite (bite-sized English lessons for Spanish-speaking students 16+). New lessons are saved as drafts; only published lessons can be assigned as homework. Use list_classes / list_lessons to find ids.',
      })
    }
    case 'ping':
      return ok(id, {})
    case 'tools/list':
      return ok(id, { tools: TOOLS })
    case 'tools/call': {
      const name = String(params.name ?? '')
      try {
        const data = await callTool(name, (params.arguments as Record<string, unknown>) ?? {}, token, origin)
        return ok(id, { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], structuredContent: Array.isArray(data) ? { items: data } : data })
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Something went wrong'
        return ok(id, { content: [{ type: 'text', text: message }], isError: true })
      }
    }
    case 'resources/list':
      return ok(id, { resources: [] })
    case 'prompts/list':
      return ok(id, { prompts: [] })
    default:
      return fail(id, -32601, `Method not found: ${method}`)
  }
}

export default async (req: Request, context: Context) => {
  if (req.method !== 'POST') {
    return new Response('English Bite MCP server. Connect it from Claude as a custom connector.', {
      status: 405,
      headers: { Allow: 'POST', 'Content-Type': 'text/plain' },
    })
  }

  const bearer = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  const token = context.params?.token ?? bearer ?? ''
  if (!/^eb_[0-9a-f]{48}$/.test(token)) {
    return Response.json(fail(null, -32001, 'Missing or malformed token. Copy your connector URL from English Bite → Import from AI.'), { status: 401 })
  }

  let body: RpcMsg | RpcMsg[]
  try {
    body = await req.json()
  } catch {
    return Response.json(fail(null, -32700, 'Parse error'), { status: 400 })
  }

  const origin = new URL(req.url).origin
  const msgs = Array.isArray(body) ? body : [body]

  // reject a wrong/revoked token when Claude first connects
  if (msgs.some((m) => m?.method === 'initialize')) {
    try {
      await rpc('mcp_list_classes', { p_token: token })
    } catch (e) {
      return Response.json(fail(null, -32001, e instanceof Error ? e.message : 'Invalid token'), { status: 401 })
    }
  }
  const replies = (await Promise.all(msgs.map((m) => (m && m.id !== undefined && m.method ? handle(m, token, origin) : null)))).filter(Boolean)

  // only notifications / responses → 202 with no body
  if (!replies.length) return new Response(null, { status: 202 })
  return Response.json(Array.isArray(body) ? replies : replies[0])
}

export const config: Config = {
  path: ['/mcp', '/mcp/:token'],
  // plenty for a teacher chatting with Claude, stops anyone hammering the endpoint
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
