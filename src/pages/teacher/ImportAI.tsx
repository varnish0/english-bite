import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, CheckCircle, Copy, WarningCircle } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { AI_PROMPT, EXAMPLE_JSON, parseLesson } from '../../lib/lessonImport'
import { PILL_META, PillIcon, pillSummary } from '../../components/pillMeta'
import { Buddy } from '../../components/Buddy'
import { Button } from '../../components/ui'
import { PageTitle } from '../../components/Shells'
import { LevelTag } from '../student/LessonCard'
import McpCard from './McpCard'

function Step({ n, title, action, children }: { n: number; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="p-5 rounded-[22px] border-2 border-line bg-surface flex flex-col gap-3 min-w-0">
      <div className="flex items-center gap-2.5">
        <span className="w-8 h-8 rounded-full bg-primary text-white grid place-items-center font-head font-black">{n}</span>
        <h2 className="m-0 font-head font-black text-lg">{title}</h2>
        <div className="ml-auto">{action}</div>
      </div>
      {children}
    </section>
  )
}

export default function ImportAI() {
  const nav = useNavigate()
  const [json, setJson] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const { lesson, error } = useMemo(() => parseLesson(json), [json])
  const bad = lesson ? lesson.pills.filter((p) => p.errors.length).length : 0

  async function copy() {
    try {
      await navigator.clipboard.writeText(AI_PROMPT)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* the prompt is selectable as a fallback */
    }
  }

  async function importDraft() {
    if (!lesson) return
    setBusy(true)
    setSaveError(null)
    const { data, error } = await supabase.rpc('save_lesson', {
      p_id: null,
      p_title: lesson.title,
      p_level: lesson.level,
      p_topic: lesson.topic,
      p_status: 'draft',
      p_pills: lesson.pills.map((p) => ({ type: p.type, content: p.content })),
    })
    setBusy(false)
    if (error) return setSaveError(error.message.includes('pill_type') ? 'One pill has an unknown type. Fix it in the JSON and try again.' : error.message)
    nav(`/teacher/lessons/${data}`)
  }

  return (
    <div className="max-w-[1240px] flex flex-col gap-5">
      <PageTitle title="Import from AI" />
      <p className="-mt-3 m-0 text-muted max-w-[640px]">Ask any AI to write a lesson in our format, paste the JSON, check it, and import it as a draft. You can edit everything afterwards.</p>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <Step
            n={1}
            title="Copy the prompt"
            action={
              <button onClick={copy} className="min-h-10 px-3 rounded-xl bg-indigo text-white font-head font-black text-sm flex gap-1.5 items-center cursor-pointer shadow-[0_3px_0_var(--indigo-dk)] active:translate-y-[3px] active:shadow-none">
                {copied ? <Check weight="bold" /> : <Copy weight="bold" />} {copied ? 'Copied!' : 'Copy prompt'}
              </button>
            }
          >
            <p className="m-0 text-sm text-muted">Paste it into Claude, ChatGPT or Gemini and replace the topic and level in brackets.</p>
            <pre className="m-0 p-3.5 rounded-2xl bg-surface-2 text-[13px] leading-relaxed whitespace-pre-wrap max-h-[260px] overflow-auto select-all font-mono">{AI_PROMPT}</pre>
          </Step>
          <Step
            n={2}
            title="Paste the JSON"
            action={<button onClick={() => setJson(EXAMPLE_JSON)} className="text-indigo-ink font-head font-extrabold text-sm cursor-pointer">Use example</button>}
          >
            <textarea
              aria-label="Lesson JSON"
              value={json}
              onChange={(e) => setJson(e.target.value)}
              spellCheck={false}
              placeholder='{ "title": "…", "level": "B1", "pills": [ … ] }'
              className="min-h-[220px] p-3.5 rounded-2xl border-2 border-line bg-bg font-mono text-[13px] outline-none focus:border-indigo resize-y"
            />
            {error && (
              <div role="alert" className="flex gap-2 items-start text-err-ink font-semibold text-sm">
                <WarningCircle weight="fill" size={18} className="shrink-0 mt-0.5" /> {error}
              </div>
            )}
          </Step>
        </div>

        <div className="flex flex-col gap-4 min-w-0">
          <Step n={3} title="Preview">
            {!lesson ? (
              <div className="py-8 flex flex-col items-center gap-2 text-center text-muted">
                <Buddy kind="fox" size={80} />
                Paste JSON on the left and your pills appear here.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <b className="font-head font-black text-lg">{lesson.title}</b>
                  <LevelTag level={lesson.level} />
                  {lesson.topic && <span className="text-muted text-sm font-semibold">{lesson.topic}</span>}
                </div>
                <div className={`flex gap-1.5 items-center font-semibold text-sm ${bad ? 'text-warn-ink' : 'text-ok-ink'}`}>
                  {bad ? <WarningCircle weight="fill" /> : <CheckCircle weight="fill" />}
                  {lesson.pills.length - bad} valid pills{bad ? ` · ${bad} need fixing (you can fix them in the editor)` : ''}
                </div>
                <div className="flex flex-col gap-1.5 max-h-[380px] overflow-auto">
                  {lesson.pills.map((p, i) => {
                    const known = p.type in PILL_META
                    return (
                      <div key={i} className={`p-2 rounded-2xl border-2 flex items-center gap-2.5 ${p.errors.length ? 'border-warn bg-warn-soft' : 'border-line'}`}>
                        {known ? <PillIcon type={p.type} size={34} /> : <span className="w-[34px] h-[34px] rounded-xl bg-err-soft text-err grid place-items-center"><WarningCircle weight="fill" /></span>}
                        <div className="min-w-0 flex-1">
                          <div className="font-head font-extrabold text-[13px] text-muted">{i + 1} · {known ? PILL_META[p.type].label : `Unknown type "${p.type}"`}</div>
                          <div className="text-sm font-semibold truncate">{known ? pillSummary(p.type, p.content) : ''}</div>
                          {p.errors.length > 0 && <div className="text-xs text-warn-ink font-semibold">{p.errors[0]}</div>}
                        </div>
                      </div>
                    )
                  })}
                </div>
                {saveError && <div role="alert" className="text-err-ink font-semibold text-sm">{saveError}</div>}
                <Button onClick={importDraft} loading={busy} disabled={lesson.pills.some((p) => !(p.type in PILL_META))}>
                  Import as draft
                </Button>
              </>
            )}
          </Step>

          <McpCard />
        </div>
      </div>
    </div>
  )
}
