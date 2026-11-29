import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lightning, Target, Microphone } from '@phosphor-icons/react'
import { Buddy, type BuddyKind } from '../components/Buddy'
import { Button, Logo } from '../components/ui'

const TILES: { kind: BuddyKind; bg: string; shadow: string; rot: number; dy: number; mood: 'happy' | 'cheer' }[] = [
  { kind: 'dog', bg: 'var(--primary)', shadow: 'var(--primary-dk)', rot: -3, dy: 0, mood: 'cheer' },
  { kind: 'cat', bg: 'var(--indigo)', shadow: 'var(--indigo-dk)', rot: 2, dy: 16, mood: 'happy' },
  { kind: 'fox', bg: 'var(--warn)', shadow: 'var(--warn-dk)', rot: 2, dy: 0, mood: 'happy' },
  { kind: 'wolf', bg: 'var(--teal)', shadow: 'var(--teal-dk)', rot: -2, dy: 16, mood: 'happy' },
]

const BENEFITS = [
  { icon: Lightning, title: '30–60 second pills', text: 'Small exercises you can finish on the bus.' },
  { icon: Target, title: 'Homework from your teacher', text: 'See what is due and get instant feedback.' },
  { icon: Microphone, title: 'Speak it out loud', text: 'Practise pronunciation word by word.' },
]

export default function Landing() {
  const nav = useNavigate()
  return (
    <div className="min-h-svh bg-bg flex flex-col">
      <header className="flex items-center gap-2.5 pt-8 sm:pt-11 px-4 sm:px-6 max-w-[1200px] w-full mx-auto">
        <Buddy kind="dog" size={40} />
        <Logo />
        <Button variant="ghost" className="ml-auto" onClick={() => nav('/login')}>
          Log in
        </Button>
      </header>

      <main className="flex flex-wrap gap-8 items-center px-4 sm:px-6 pt-7 pb-8 max-w-[1200px] w-full mx-auto">
        <div className="flex-[1_1_320px] flex flex-col gap-4">
          <h1 className="m-0 font-head font-black text-[clamp(40px,6vw,76px)] leading-none tracking-[-.02em] text-balance">
            English in small <span className="text-primary">pills.</span>
          </h1>
          <p className="m-0 text-lg leading-normal text-muted max-w-[480px] text-pretty">
            Tiny 30–60 second exercises. Open the app, do today's pills, done.
          </p>
          <div className="flex flex-wrap gap-3 mt-1.5">
            <Button className="flex-[1_1_200px]" onClick={() => nav('/signup')}>
              Get started
            </Button>
            <Button variant="secondary" className="flex-[1_1_200px]" onClick={() => nav('/login')}>
              I have an account
            </Button>
          </div>
        </div>

        <div className="flex-[1_1_300px] grid grid-cols-2 gap-3 max-w-[460px] mx-auto">
          {TILES.map((t, i) => (
            <motion.div
              key={t.kind}
              initial={{ opacity: 0, scale: 0.6, rotate: 0 }}
              animate={{ opacity: 1, scale: 1, rotate: t.rot, y: t.dy }}
              transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 260, damping: 16 }}
              whileHover={{ scale: 1.04, rotate: 0 }}
              className="aspect-square rounded-[28px] grid place-items-center"
              style={{ background: t.bg, boxShadow: `0 6px 0 ${t.shadow}` }}
            >
              <Buddy kind={t.kind} mood={t.mood} size={i === 0 ? 120 : 110} followPointer />
            </motion.div>
          ))}
        </div>
      </main>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 px-4 sm:px-6 pt-4 pb-10 max-w-[1200px] w-full mx-auto">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="p-5 rounded-[22px] bg-surface border-2 border-line flex gap-3.5 items-start">
            <span className="w-11 h-11 shrink-0 rounded-[14px] bg-primary-soft text-primary-ink grid place-items-center">
              <Icon weight="fill" size={22} />
            </span>
            <div>
              <div className="font-head font-black text-[17px]">{title}</div>
              <div className="text-muted text-[15px]">{text}</div>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
