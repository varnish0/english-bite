import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CaretRight, Fire, Lightning, Moon, SignOut, UsersThree } from '@phosphor-icons/react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { useTheme } from '../../lib/theme'
import { Buddy, BUDDIES, type BuddyKind } from '../../components/Buddy'

export default function Profile() {
  const nav = useNavigate()
  const { profile, session, refreshProfile, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const [classes, setClasses] = useState<string[]>([])

  useEffect(() => {
    supabase
      .from('class_members')
      .select('classes(name)')
      .then(({ data }) => setClasses((data ?? []).map((r) => (r.classes as unknown as { name: string })?.name).filter(Boolean)))
  }, [])

  async function pick(kind: BuddyKind) {
    if (kind === profile!.buddy) return
    await supabase.from('profiles').update({ buddy: kind }).eq('id', profile!.id)
    refreshProfile()
  }

  const dark = theme === 'dark'
  return (
    <div className="px-4 sm:px-5 pt-8 sm:pt-11 max-w-[760px] mx-auto flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <div className="w-[88px] h-[88px] shrink-0 rounded-full bg-primary-soft border-[3px] border-primary grid place-items-center overflow-hidden">
          <Buddy kind={profile!.buddy} size={72} />
        </div>
        <div className="min-w-0">
          <h1 className="m-0 font-head font-black text-[26px] truncate">{profile!.full_name || 'You'}</h1>
          <div className="text-muted text-[15px]">{classes.join(' · ') || 'No class yet'}</div>
          <div className="text-muted text-[13px] truncate">{session!.user.email}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-4 rounded-[20px] border-2 border-line bg-surface">
          <Fire weight="fill" size={26} className="text-warn" />
          <div className="font-head font-black text-[28px]">{profile!.streak}</div>
          <div className="text-[13px] text-muted">day streak</div>
        </div>
        <div className="p-4 rounded-[20px] border-2 border-line bg-surface">
          <Lightning weight="fill" size={26} className="text-indigo" />
          <div className="font-head font-black text-[28px]">{profile!.xp}</div>
          <div className="text-[13px] text-muted">total XP</div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <h2 className="m-0 font-head font-black text-lg">Study buddy</h2>
        <div className="flex gap-2.5 flex-wrap" role="radiogroup" aria-label="Study buddy">
          {BUDDIES.map((b) => {
            const on = b.kind === profile!.buddy
            return (
              <motion.button
                key={b.kind}
                role="radio"
                aria-checked={on}
                title={b.name}
                whileTap={{ scale: 0.92 }}
                onClick={() => pick(b.kind)}
                className={`w-[72px] h-[72px] rounded-[20px] border-[3px] grid place-items-center cursor-pointer ${on ? 'border-primary bg-primary-soft' : 'border-line bg-surface'}`}
              >
                <Buddy kind={b.kind} mood={on ? 'cheer' : 'happy'} size={54} />
              </motion.button>
            )
          })}
        </div>
      </div>

      <div className="rounded-[20px] border-2 border-line bg-surface overflow-hidden">
        <button onClick={toggle} role="switch" aria-checked={dark} className="w-full min-h-[60px] px-4 flex items-center gap-3 cursor-pointer font-bold border-b-2 border-line">
          <Moon weight="bold" size={22} /> Dark mode
          <span className={`ml-auto w-[52px] h-[30px] rounded-full relative transition-colors ${dark ? 'bg-ok' : 'bg-line'}`}>
            <span className={`absolute top-[3px] w-6 h-6 rounded-full bg-white shadow transition-[left] ${dark ? 'left-[25px]' : 'left-[3px]'}`} />
          </span>
        </button>
        <button onClick={() => nav('/join?another=1')} className="w-full min-h-[60px] px-4 flex items-center gap-3 cursor-pointer font-bold">
          <UsersThree weight="bold" size={22} /> Join another class
          <CaretRight weight="bold" className="ml-auto text-muted" />
        </button>
      </div>

      <button
        onClick={signOut}
        className="min-h-14 rounded-2xl border-2 border-line bg-surface text-err-ink font-head font-black tracking-[.04em] uppercase shadow-[0_4px_0_var(--line)] flex items-center justify-center gap-2 cursor-pointer active:translate-y-1 active:shadow-none"
      >
        <SignOut weight="bold" /> Log out
      </button>
    </div>
  )
}
