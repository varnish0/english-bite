import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BackButton } from '../../components/ui'
import { motion } from 'framer-motion'
import { supabase } from '../../lib/supabase'
import { Buddy } from '../../components/Buddy'
import { Button } from '../../components/ui'
import { useAuth } from '../../auth/AuthProvider'

const CODE_RE = /^ENG-?[A-Z0-9]{4}$/i

export default function JoinClass() {
  const nav = useNavigate()
  const another = useSearchParams()[0].has('another')
  const { signOut } = useAuth()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const valid = CODE_RE.test(code.trim())

  async function join() {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('join_class', { code: code.trim() })
    setBusy(false)
    if (error) return setError(error.message)
    if (!(data as { id?: string } | null)?.id) return setError("We couldn't find that class. Check the code.")
    nav(another ? '/profile' : '/buddy', { replace: true })
  }

  return (
    <div className="min-h-svh bg-bg flex px-4 sm:px-6 pt-8 sm:pt-11 pb-7">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) join()
        }}
        className="w-full max-w-[440px] mx-auto flex flex-col gap-[22px]"
      >
        {another ? <BackButton to="/profile" /> : <div className="text-muted font-head font-extrabold text-[13px] tracking-[.06em] uppercase">Step 1 of 2</div>}
        <div className="flex flex-col items-center gap-2 mt-5">
          <Buddy mood={error ? 'oops' : 'happy'} size={120} followPointer />
          <div className="px-4 py-3 rounded-[18px] bg-surface border-2 border-line font-semibold text-[15px] text-center">
            Ask your teacher for the class code — it looks like <b>ENG-4K7P</b>
          </div>
        </div>
        <h1 className="mt-2 mb-0 font-head font-black text-[30px] leading-[1.1] text-center">{another ? 'Join another class' : 'Join your class'}</h1>
        <motion.input
          aria-label="Class code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase())
            setError(null)
          }}
          placeholder="ENG-____"
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          animate={error ? { x: [0, -6, 6, -6, 6, 0] } : { x: 0 }}
          transition={{ duration: 0.35 }}
          className={`min-h-20 text-center rounded-[20px] border-[3px] bg-surface font-head font-black text-[32px] sm:text-[36px] tracking-[.14em] uppercase outline-none shadow-[0_4px_0_var(--line)] min-w-0
            ${error ? 'border-err' : valid ? 'border-ok' : 'border-line'}`}
        />
        <div className={`text-center text-sm font-semibold ${error ? 'text-err-ink' : valid ? 'text-ok-ink' : 'text-muted'}`}>
          {error ?? (valid ? 'Looks good!' : '4 letters or numbers after ENG-')}
        </div>
        <Button type="submit" className="mt-auto" disabled={!valid} loading={busy}>
          Join class
        </Button>
        {!another && (
          <button type="button" onClick={signOut} className="self-center text-muted font-head font-extrabold text-sm underline cursor-pointer">
            Log out
          </button>
        )}
      </form>
    </div>
  )
}
