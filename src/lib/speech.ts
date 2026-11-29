// Browser text-to-speech and speech recognition (no server, free).

let cachedVoice: SpeechSynthesisVoice | null | undefined

function bestVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined) return cachedVoice
  const voices = window.speechSynthesis?.getVoices() ?? []
  if (!voices.length) return null // not loaded yet; try again next time
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'))
  const rank = (v: SpeechSynthesisVoice) => {
    let r = 0
    if (/natural|neural|premium|enhanced/i.test(v.name)) r += 8
    if (/google|microsoft|samantha|daniel|serena|aria|jenny|sonia|libby/i.test(v.name)) r += 4
    if (/en-gb/i.test(v.lang)) r += 2
    if (/en-us/i.test(v.lang)) r += 1
    if (v.localService) r += 1
    return r
  }
  cachedVoice = english.sort((a, b) => rank(b) - rank(a))[0] ?? null
  return cachedVoice
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = undefined
  }
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Read English text aloud. `slow` for the snail button. */
export function say(text: string, slow = false) {
  if (!canSpeak() || !text) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const v = bestVoice()
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-GB'
  u.rate = slow ? 0.6 : 0.95
  window.speechSynthesis.speak(u)
}

// ───────── speech recognition (Chrome, Edge, Safari; not Firefox)

type Recognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

function Ctor(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const canListen = () => typeof window !== 'undefined' && Ctor() !== null

/**
 * Listen once. Resolves with every alternative transcript heard
 * (the caller picks the one closest to the target sentence).
 */
export function listenOnce(): { result: Promise<string[]>; stop: () => void } {
  const C = Ctor()
  if (!C) return { result: Promise.reject(new Error('unsupported')), stop: () => {} }
  const rec = new C()
  rec.lang = 'en-US'
  rec.interimResults = false
  rec.maxAlternatives = 5
  rec.continuous = false
  const result = new Promise<string[]>((resolve, reject) => {
    let heard: string[] = []
    rec.onresult = (e) => {
      const first = e.results[0]
      heard = Array.from({ length: first.length }, (_, i) => first[i].transcript)
    }
    rec.onerror = (e) => reject(new Error(e.error))
    rec.onend = () => resolve(heard)
  })
  rec.start()
  return { result, stop: () => rec.stop() }
}
