import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EnvelopeSimpleOpen, WarningCircle } from '@phosphor-icons/react'
import { supabase, authErrorText } from '../lib/supabase'
import { AuthLayout } from './AuthLayout'
import { Button, Notice, TextField } from '../components/ui'

export default function Signup() {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checkInbox, setCheckInbox] = useState(false)
  const [busy, setBusy] = useState(false)

  const pwErr = touched && pw.length < 8 ? 'At least 8 characters, please.' : null

  async function submit() {
    setTouched(true)
    setError(null)
    if (!name.trim()) return setError('Tell us your name.')
    if (!email.includes('@')) return setError('That email does not look right.')
    if (pw.length < 8) return
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: pw,
      options: { data: { full_name: name.trim() } },
    })
    setBusy(false)
    if (error) return setError(authErrorText(error.message))
    // If email confirmation is on, there is no session yet
    if (!data.session) return setCheckInbox(true)
    nav('/join', { replace: true })
  }

  return (
    <AuthLayout
      title="Create your account"
      sub="Takes 20 seconds."
      mood={error ? 'oops' : 'cheer'}
      onSubmit={submit}
      footer={
        <>
          {!checkInbox && (
            <Button type="submit" className="w-full" loading={busy}>
              Create account
            </Button>
          )}
          <span className="text-muted text-[15px]">
            Already have one? <Link to="/login">Log in</Link>
          </span>
        </>
      }
    >
      {checkInbox ? (
        <Notice icon={<EnvelopeSimpleOpen weight="fill" size={24} />}>
          <div className="font-bold">Account created</div>
          It needs to be activated before you can log in. Ask your teacher.
        </Notice>
      ) : (
        <>
          <TextField label="Your name" autoComplete="name" placeholder="First and last name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Email" type="email" autoComplete="email" placeholder="you@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={pw}
            error={pwErr}
            onChange={(e) => setPw(e.target.value)}
            onBlur={() => pw && setTouched(true)}
          />
          {error && (
            <Notice tone="err" icon={<WarningCircle weight="fill" size={24} />}>
              {error}
            </Notice>
          )}
        </>
      )}
    </AuthLayout>
  )
}
