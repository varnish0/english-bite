import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { Buddy, BUDDIES, type BuddyKind } from '../../components/Buddy'
import { Button } from '../../components/ui'

export default function PickBuddy() {
  const nav = useNavigate()
  const { profile, refreshProfile } = useAuth()
  const [pick, setPick] = useState<BuddyKind>(profile?.buddy ?? 'dog')
  const [busy, setBusy] = useState(false)
  const name = BUDDIES.find((b) => b.kind === pick)!.name

  async function save() {
    setBusy(true)
    await supabase.from('profiles').update({ buddy: pick }).eq('id', profile!.id)
    await refreshProfile()
    setBusy(false)
    nav('/today', { replace: true })
  }

  return (
    <div className="min-h-svh bg-bg flex px-4 sm:px-6 pt-8 sm:pt-11 pb-7">
      <div className="w-full max-w-[520px] mx-auto flex flex-col gap-[18px]">
        <div className="text-muted font-head font-extrabold text-[13px] tracking-[.06em] uppercase">Step 2 of 2</div>
        <div>
          <h1 className="m-0 font-head font-black text-[30px] leading-[1.1]">Pick your study buddy</h1>
          <p className="mt-1.5 mb-0 text-muted text-base">They'll cheer you on. You can switch later.</p>
        </div>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Study buddy">
          {BUDDIES.map((b) => {
            const on = b.kind === pick
            return (
              <motion.button
                key={b.kind}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPick(b.kind)}
                whileTap={{ scale: 0.96 }}
                className={`pt-4 px-2.5 pb-3.5 rounded-[22px] border-[3px] flex flex-col items-center gap-1.5 cursor-pointer
                  ${on ? 'border-primary bg-primary-soft shadow-[0_4px_0_var(--primary)]' : 'border-line bg-surface shadow-[0_4px_0_var(--line)]'}`}
              >
                <Buddy kind={b.kind} mood={on ? 'cheer' : 'happy'} size={88} />
                <span className="font-head font-black text-lg">{b.name}</span>
                <span className="text-[13px] text-muted text-center">{b.note}</span>
              </motion.button>
            )
          })}
        </div>
        <Button className="mt-auto" onClick={save} loading={busy}>
          Let's go, {name}!
        </Button>
      </div>
    </div>
  )
}
