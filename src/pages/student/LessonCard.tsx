import { Link } from 'react-router-dom'
import { CheckCircle, Play } from '@phosphor-icons/react'
import { LEVEL_COLORS, type StudentLesson } from './useLessons'

export function LevelTag({ level }: { level: string }) {
  const [bg, fg] = LEVEL_COLORS[level] ?? LEVEL_COLORS.A2
  return (
    <span className="px-2.5 py-0.5 rounded-full font-head font-black text-xs" style={{ background: bg, color: fg }}>
      {level}
    </span>
  )
}

export function LessonCard({ lesson }: { lesson: StudentLesson }) {
  const done = lesson.best !== null
  return (
    <Link
      to={`/lesson/${lesson.id}`}
      className="p-4 rounded-[22px] border-2 border-line bg-surface shadow-[0_4px_0_var(--line)] flex items-center gap-3.5 no-underline hover:no-underline text-ink active:translate-y-1 active:shadow-none transition-transform"
    >
      <span className={`w-12 h-12 shrink-0 rounded-2xl grid place-items-center ${done ? 'bg-ok-soft text-ok' : 'bg-primary-soft text-primary'}`}>
        {done ? <CheckCircle weight="fill" size={26} /> : <Play weight="fill" size={22} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-head font-black text-[17px] leading-tight">{lesson.title}</div>
        <div className="flex items-center gap-2 mt-1 text-[13px] text-muted font-semibold flex-wrap">
          <LevelTag level={lesson.level} />
          {lesson.topic && <span>{lesson.topic}</span>}
          <span>· {lesson.pills} pills</span>
        </div>
      </div>
      {done && <span className="font-head font-black text-ok-ink">{lesson.best}%</span>}
    </Link>
  )
}
