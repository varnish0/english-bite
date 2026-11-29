import { useEffect, useRef, useState } from 'react'
import { motion, useAnimationControls, useReducedMotion, type Transition } from 'framer-motion'

export type BuddyKind = 'dog' | 'wolf' | 'cat' | 'fox'
export type BuddyMood = 'happy' | 'cheer' | 'oops' | 'listening' | 'sleepy' | 'worried'

export const BUDDIES: { kind: BuddyKind; name: string; note: string }[] = [
  { kind: 'dog', name: 'Barky', note: 'Loyal. Never skips a day.' },
  { kind: 'wolf', name: 'Luna', note: 'Loves late-night review.' },
  { kind: 'cat', name: 'Miso', note: 'Picky about grammar.' },
  { kind: 'fox', name: 'Pepper', note: 'Quick with new words.' },
]

const PALETTE: Record<BuddyKind, { fur: string; ear: string; inner: string; muzzle: string; nose: string }> = {
  dog: { fur: '#F2B24C', ear: '#9A5B2E', inner: '#9A5B2E', muzzle: '#FFF1DC', nose: '#3A2618' },
  wolf: { fur: '#8E9BB8', ear: '#5B6683', inner: '#E8D9E6', muzzle: '#EEF1F8', nose: '#2B2F3A' },
  cat: { fur: '#6C5CE7', ear: '#4A3CB8', inner: '#FF9EB8', muzzle: '#EEEAFF', nose: '#FF7A9C' },
  fox: { fur: '#FF7A3D', ear: '#3A2618', inner: '#3A2618', muzzle: '#FFF6EC', nose: '#3A2618' },
}

const INK = '#2B2118'
const fillBox = { transformBox: 'fill-box' as const }

type Props = {
  kind?: BuddyKind
  mood?: BuddyMood
  size?: number
  /** Pupils follow the mouse pointer (desktop). */
  followPointer?: boolean
  className?: string
  title?: string
}

/**
 * Animated study buddy. Every part (ears, eyes, brows, mouth) is its own
 * SVG group so Framer Motion can move it independently:
 *  - idle: breathing, random blinks, occasional ear twitch
 *  - cheer: crouch → jump → squash on landing, ears flap
 *  - oops: ears droop, head shake
 *  - listening: head tilt, one ear up, sound rings
 *  - sleepy: eyes closed, slow breathing, floating Z's
 *  - worried: raised brows, small tremble
 */
export function Buddy({ kind = 'dog', mood = 'happy', size = 120, followPointer = false, className, title }: Props) {
  const c = PALETTE[kind] ?? PALETTE.dog
  const reduce = useReducedMotion()
  const body = useAnimationControls()
  const svgRef = useRef<SVGSVGElement>(null)
  const [blink, setBlink] = useState(false)
  const [twitch, setTwitch] = useState(0)
  const [look, setLook] = useState({ x: 0, y: 0 })

  // Random blinking every 2–6 s (not while sleeping or cheering with closed eyes)
  useEffect(() => {
    if (reduce) return
    let t: ReturnType<typeof setTimeout>
    const loop = () => {
      t = setTimeout(() => {
        setBlink(true)
        setTimeout(() => setBlink(false), 140)
        loop()
      }, 2000 + Math.random() * 4000)
    }
    loop()
    return () => clearTimeout(t)
  }, [reduce])

  // Occasional ear twitch while idle
  useEffect(() => {
    if (reduce || mood !== 'happy') return
    const id = setInterval(() => setTwitch((n) => n + 1), 4500 + Math.random() * 3000)
    return () => clearInterval(id)
  }, [reduce, mood])

  // Pupils follow the pointer
  useEffect(() => {
    if (!followPointer || reduce) return
    const onMove = (e: PointerEvent) => {
      const r = svgRef.current?.getBoundingClientRect()
      if (!r) return
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      const d = Math.max(1, Math.hypot(dx, dy))
      const k = Math.min(1, d / 300)
      setLook({ x: (dx / d) * 2.6 * k, y: (dy / d) * 2.2 * k })
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [followPointer, reduce])

  // Whole-body reaction when the mood changes
  useEffect(() => {
    if (reduce) {
      body.set({ y: 0, scaleX: 1, scaleY: 1, rotate: 0, x: 0 })
      return
    }
    const loop = { repeat: Infinity, ease: 'easeInOut' } as const
    if (mood === 'cheer') {
      body
        .start({
          y: [0, 4, -22, 0, 0],
          scaleX: [1, 1.08, 0.94, 1.1, 1],
          scaleY: [1, 0.9, 1.08, 0.9, 1],
          transition: { duration: 0.75, times: [0, 0.18, 0.5, 0.82, 1], ease: 'easeOut' },
        })
        .then(() => body.start({ y: [0, -5, 0], transition: { duration: 1.2, ...loop } }))
    } else if (mood === 'oops') {
      body
        .start({ x: [0, -5, 5, -3, 3, 0], rotate: [0, -3, 3, -2, 0], transition: { duration: 0.5 } })
        .then(() => body.start({ y: [0, 1.5, 0], transition: { duration: 2.4, ...loop } }))
    } else if (mood === 'worried') {
      body.start({ x: [0, -1.2, 1.2, 0], transition: { duration: 0.35, ...loop, repeatDelay: 1.2 } })
    } else if (mood === 'listening') {
      body.start({ rotate: [0, -8, -6, -8], transition: { duration: 1.6, ...loop } })
    } else if (mood === 'sleepy') {
      body.start({ scaleY: [1, 1.035, 1], scaleX: [1, 0.99, 1], transition: { duration: 3.2, ...loop } })
    } else {
      body.start({ x: 0, rotate: 0, y: 0, scaleY: [1, 1.025, 1], scaleX: [1, 0.99, 1], transition: { duration: 2.6, ...loop } })
    }
  }, [mood, reduce, body])

  const eyesClosed = mood === 'sleepy'
  const happyEyes = mood === 'cheer'
  const showBrows = mood === 'oops' || mood === 'worried'
  const earDown = mood === 'oops' || mood === 'sleepy'

  const earSpring: Transition = { type: 'spring', stiffness: 260, damping: 12 }
  const leftEar = earDown ? 18 : mood === 'listening' ? -14 : mood === 'cheer' ? -10 : 0
  const rightEar = earDown ? -18 : mood === 'cheer' ? 10 : 0
  const earAnim = (base: number, dir: 1 | -1) =>
    mood === 'cheer' && !reduce
      ? { rotate: [base, base + 14 * dir, base - 6 * dir, base], transition: { duration: 0.6, repeat: Infinity, repeatDelay: 0.6 } }
      : { rotate: twitch % 2 && dir === 1 && !reduce ? [base, base - 12, base] : base, transition: earSpring }

  return (
    <svg
      ref={svgRef}
      viewBox="-10 -24 140 150"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={title ?? `${kind} buddy, ${mood}`}
      style={{ display: 'block', overflow: 'visible' }}
    >
      {/* ground shadow reacts to the jump */}
      <motion.ellipse
        cx="60" cy="112" rx="30" ry="5" fill="rgba(43,33,24,.12)"
        animate={mood === 'cheer' && !reduce ? { scaleX: [1, 1.1, 0.6, 1.15, 1] } : { scaleX: 1 }}
        transition={{ duration: 0.75 }}
        style={{ ...fillBox, transformOrigin: 'center' }}
      />

      <motion.g animate={body} style={{ ...fillBox, transformOrigin: '50% 100%' }}>
        {/* EARS */}
        {kind === 'dog' ? (
          <>
            <motion.g style={{ ...fillBox, transformOrigin: '70% 15%' }} animate={earAnim(leftEar, 1)}>
              <ellipse cx="22" cy="60" rx="13" ry="27" transform="rotate(20 22 60)" fill={c.ear} />
            </motion.g>
            <motion.g style={{ ...fillBox, transformOrigin: '30% 15%' }} animate={earAnim(rightEar, -1)}>
              <ellipse cx="98" cy="60" rx="13" ry="27" transform="rotate(-20 98 60)" fill={c.ear} />
            </motion.g>
          </>
        ) : (
          <>
            <motion.g style={{ ...fillBox, transformOrigin: '80% 95%' }} animate={earAnim(-leftEar, -1)}>
              <path d="M22 50 L28 8 L58 32 Z" fill={c.fur} stroke={c.fur} strokeWidth="6" strokeLinejoin="round" />
              <path d="M30 40 L32 20 L47 32 Z" fill={c.inner} stroke={c.inner} strokeWidth="3" strokeLinejoin="round" />
            </motion.g>
            <motion.g style={{ ...fillBox, transformOrigin: '20% 95%' }} animate={earAnim(-rightEar, 1)}>
              <path d="M98 50 L92 8 L62 32 Z" fill={c.fur} stroke={c.fur} strokeWidth="6" strokeLinejoin="round" />
              <path d="M90 40 L88 20 L73 32 Z" fill={c.inner} stroke={c.inner} strokeWidth="3" strokeLinejoin="round" />
            </motion.g>
          </>
        )}

        {/* HEAD */}
        <circle cx="60" cy="64" r="40" fill={c.fur} />
        {kind === 'dog' && <ellipse cx="78" cy="54" rx="13" ry="12" fill={c.ear} opacity=".55" />}
        {kind === 'wolf' && <path d="M52 26 Q60 22 68 26 L64 48 Q60 52 56 48 Z" fill={c.muzzle} opacity=".7" />}
        {kind === 'fox' && <path d="M20 70 Q30 100 60 96 Q90 100 100 70 Q84 86 60 86 Q36 86 20 70 Z" fill={c.muzzle} />}
        <ellipse cx="60" cy="83" rx="23" ry="16" fill={c.muzzle} />
        <motion.circle cx="33" cy="76" r="6" fill="#FF7E8A" animate={{ opacity: mood === 'cheer' ? 0.6 : 0.35 }} />
        <motion.circle cx="87" cy="76" r="6" fill="#FF7E8A" animate={{ opacity: mood === 'cheer' ? 0.6 : 0.35 }} />

        {/* EYES */}
        {happyEyes || eyesClosed ? (
          <g>
            <path d={eyesClosed ? 'M38 60 Q45 65 52 60' : 'M38 62 Q45 52 52 62'} stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <path d={eyesClosed ? 'M68 60 Q75 65 82 60' : 'M68 62 Q75 52 82 62'} stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <motion.g
            animate={{ scaleY: blink ? 0.1 : 1, y: mood === 'oops' ? 2 : 0 }}
            transition={{ duration: 0.07 }}
            style={{ ...fillBox, transformOrigin: 'center' }}
          >
            <motion.g animate={{ x: look.x, y: look.y }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
              <circle cx="45" cy="60" r={mood === 'worried' ? 7.5 : 6.5} fill={INK} />
              <circle cx="75" cy="60" r={mood === 'worried' ? 7.5 : 6.5} fill={INK} />
              <circle cx="47.5" cy="57.5" r="2.2" fill="#fff" />
              <circle cx="77.5" cy="57.5" r="2.2" fill="#fff" />
            </motion.g>
          </motion.g>
        )}

        {/* BROWS */}
        {showBrows && (
          <motion.g initial={{ y: 4, opacity: 0 }} animate={{ y: mood === 'worried' ? -3 : 0, opacity: 1 }}>
            {mood === 'worried' ? (
              <>
                <path d="M37 47 L51 43" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M69 43 L83 47" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M37 48 L51 45" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
                <path d="M69 45 L83 48" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
              </>
            )}
          </motion.g>
        )}

        {/* NOSE */}
        <ellipse cx="60" cy="75" rx="7.5" ry="5.5" fill={c.nose} />

        {/* MOUTH */}
        {mood === 'cheer' ? (
          <motion.g initial={{ scaleY: 0.3 }} animate={{ scaleY: 1 }} style={{ ...fillBox, transformOrigin: '50% 0%' }}>
            <path d="M49 82 Q60 102 71 82 Z" fill="#5A1F1F" stroke="#5A1F1F" strokeWidth="2" strokeLinejoin="round" />
            <path d="M53.5 90 Q60 99 66.5 90 Q60 92 53.5 90 Z" fill="#FF7E8A" />
          </motion.g>
        ) : mood === 'oops' || mood === 'worried' ? (
          <path d="M51 88 Q55.5 83 60 88 Q64.5 93 69 88" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        ) : mood === 'listening' ? (
          <ellipse cx="60" cy="86" rx="4" ry="3.5" fill="#5A1F1F" />
        ) : mood === 'sleepy' ? (
          <path d="M55 86 Q60 89 65 86" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M51 83 Q55.5 89 60 83 Q64.5 89 69 83" stroke={INK} strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {kind === 'cat' && (
          <path d="M34 82 L12 78 M34 87 L13 91 M86 82 L108 78 M86 87 L107 91" stroke={c.ear} strokeWidth="2.5" strokeLinecap="round" />
        )}
      </motion.g>

      {/* EXTRAS */}
      {mood === 'sleepy' && !reduce &&
        [0, 1, 2].map((i) => (
          <motion.text
            key={i} x="100" y="30" fontSize={10 + i * 3} fontWeight={900} fill="var(--indigo, #5B4BE8)"
            initial={{ opacity: 0, x: 96, y: 34 }}
            animate={{ opacity: [0, 1, 0], x: [96, 104 + i * 4, 112 + i * 6], y: [34, 14, -6] }}
            transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }}
          >
            z
          </motion.text>
        ))}
      {mood === 'listening' && !reduce &&
        [0, 1].map((i) => (
          <motion.path
            key={i} d="M112 50 Q120 64 112 78" stroke="var(--primary, #EB5A26)" strokeWidth="3" fill="none" strokeLinecap="round"
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: [0, 1, 0], x: [0, 8 + i * 6] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.4 }}
          />
        ))}
      {mood === 'worried' && !reduce && (
        <motion.path
          d="M96 30 Q100 38 96 42 Q92 38 96 30 Z" fill="#7EC8F5"
          animate={{ y: [0, 10], opacity: [1, 0] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.6 }}
        />
      )}
    </svg>
  )
}
