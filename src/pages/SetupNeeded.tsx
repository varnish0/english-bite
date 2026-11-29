import { Buddy } from '../components/Buddy'

export default function SetupNeeded() {
  return (
    <div className="min-h-svh bg-bg grid place-items-center px-4">
      <div className="max-w-[460px] flex flex-col items-center gap-4 text-center">
        <Buddy mood="worried" size={110} />
        <h1 className="m-0 font-head font-black text-[26px]">Almost there</h1>
        <p className="m-0 text-muted">
          Supabase is not connected yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
          <code>.env.local</code> (or to Netlify's environment variables) and reload.
        </p>
      </div>
    </div>
  )
}
