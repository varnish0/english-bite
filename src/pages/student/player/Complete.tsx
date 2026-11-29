import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Fire } from '@phosphor-icons/react'
import { Buddy, type BuddyKind } from '../../../components/Buddy'
import { Button } from '../../../components/ui'
import type { Finish } from './LessonPlayer'

const CONFETTI = ['var(--primary)', 'var(--indigo)', 'var(--warn)', 'var(--ok)', 'var(--teal)', 'var(--err)']

function summary(r: Finish) {
  if (!r.scored) return 'Nice work — you read every card.'
  if (r.score === 100) return `Flawless! ${r.correct} out of ${r.scored} right.`
  if (r.score >= 80) return `Great job — ${r.correct} out of ${r.scored} right.`
  if (r.score >= 50) return `Good effort — ${r.correct} out of ${r.scored} right. Review your mistakes to level up.`
  return `${r.correct} out of ${r.scored} right. Try it again — it gets easier!`
}

export default function Complete({ lesson, result, buddy, onDone }: { lesson: { title: string }; result: Finish; buddy: BuddyKind; onDone: () => void }) {
  const reduce = useReducedMotion()
  const pieces = useMemo(
    () =>
      Array.from({ length: reduce ? 0 : 36 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 1.8 + Math.random() * 1.4,
        rot: Math.random() * 720,
        color: CONFETTI[i % CONFETTI.length],
        w: 8 + Math.random() * 6,
      })),
    [reduce],
  )

  return (
    <div className="min-h-svh bg-bg relative overflow-hidden flex flex-col px-5 pb-7">
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="absolute top-0 rounded-[3px] pointer-events-none"
          style={{ left: `${p.left}%`, width: p.w, height: p.w * 1.6, background: p.color }}
          initial={{ y: -60, rotate: 0, opacity: 1 }}
          animate={{ y: '105vh', rotate: p.rot, opacity: [1, 1, 0.6] }}
          transition={{ duration: p.dur, delay: p.delay, ease: 'easeIn' }}
        />
      ))}

      <div className="w-full max-w-[520px] mx-auto flex-1 flex flex-col gap-5 relative">
        <div className="mt-10 flex flex-col items-center gap-2.5 text-center">
          <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
            <Buddy kind={buddy} mood="cheer" size={160} />
          </motion.div>
          <h1 className="mt-1.5 mb-0 font-head font-black text-[36px] text-primary">{lesson.title.startsWith('Review') ? 'Review done!' : 'Lesson complete!'}</h1>
          <p className="m-0 text-muted text-base">{lesson.title}</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <StatBox label="Score" value={`${result.score}%`} color="var(--ok)" ink="var(--ok-ink)" delay={0.2} />
          <StatBox label="XP" value={`+${result.xp_earned}`} color="var(--indigo)" ink="var(--indigo-ink)" delay={0.3} />
          <StatBox
            label="Streak"
            value={
              <span className="flex gap-1 justify-center items-center">
                <motion.span animate={result.streak_up && !reduce ? { scale: [1, 1.5, 1], rotate: [0, -12, 0] } : {}} transition={{ delay: 0.9, duration: 0.6 }}>
                  <Fire weight="fill" className="text-warn" />
                </motion.span>
                {result.streak}
              </span>
            }
            color="var(--warn)"
            ink="var(--warn-ink)"
            dark
            delay={0.4}
          />
        </div>

        <p className="m-0 text-center text-muted font-semibold">{summary(result)}</p>
        {result.streak_up && (
          <p className="m-0 text-center font-head font-extrabold text-warn-ink">
            {result.streak === 1 ? '🔥 Streak started! Come back tomorrow to keep it going.' : `🔥 ${result.streak}-day streak! Keep it up.`}
          </p>
        )}

        <Button className="mt-auto" onClick={onDone} autoFocus>
          Continue
        </Button>
      </div>
    </div>
  )
}

function StatBox({ label, value, color, ink, dark, delay }: { label: string; value: React.ReactNode; color: string; ink: string; dark?: boolean; delay: number }) {
  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay }}
      className="rounded-[20px] border-[3px] bg-surface overflow-hidden text-center"
      style={{ borderColor: color }}
    >
      <div className="font-head font-black text-xs tracking-[.06em] py-1.5 uppercase" style={{ background: color, color: dark ? 'var(--ink)' : '#fff' }}>
        {label}
      </div>
      <div className="py-3 px-1 font-head font-black text-[28px]" style={{ color: ink }}>
        {value}
      </div>
    </motion.div>
  )
}
