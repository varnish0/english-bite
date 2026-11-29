import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { WarningCircle } from '@phosphor-icons/react'
import { supabase, authErrorText } from '../lib/supabase'
import { AuthLayout } from './AuthLayout'
import { Button, Notice, TextField } from '../components/ui'

export default function Login() {
  const nav = useNavigate()
  const loc = useLocation() as { state?: { from?: string } }
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setError(null)
    if (!email.includes('@') || !pw) return setError('Enter your email and password.')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw })
    setBusy(false)
    if (error) return setError(authErrorText(error.message))
    nav(loc.state?.from ?? '/', { replace: true })
  }

  return (
    <AuthLayout
      title="Welcome back!"
      sub="Your streak is waiting."
      mood={error ? 'oops' : 'happy'}
      onSubmit={submit}
      footer={
        <>
          <Button type="submit" className="w-full" loading={busy}>
            Log in
          </Button>
          <span className="text-muted text-[15px]">
            New here? <Link to="/signup">Create an account</Link>
          </span>
        </>
      }
    >
      <TextField label="Email" type="email" autoComplete="email" placeholder="you@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField label="Password" type="password" autoComplete="current-password" placeholder="Your password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <p className="m-0 text-[15px] text-muted">Forgot your password? Ask your teacher to reset it.</p>
      {error && (
        <Notice tone="err" icon={<WarningCircle weight="fill" size={24} />}>
          {error}
        </Notice>
      )}
    </AuthLayout>
  )
}
