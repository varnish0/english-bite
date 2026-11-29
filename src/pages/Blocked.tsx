import { useAuth } from '../auth/AuthProvider'
import { Buddy } from '../components/Buddy'
import { Button } from '../components/ui'

export default function Blocked() {
  const { signOut } = useAuth()
  return (
    <div className="min-h-svh bg-bg grid place-items-center px-4">
      <div className="max-w-[400px] text-center flex flex-col items-center gap-4">
        <Buddy mood="worried" size={110} />
        <h1 className="m-0 font-head font-black text-[26px]">Your account is paused</h1>
        <p className="m-0 text-muted">Talk to your teacher to get access again.</p>
        <Button variant="secondary" onClick={signOut}>Log out</Button>
      </div>
    </div>
  )
}
