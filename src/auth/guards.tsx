import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth, homeFor } from './AuthProvider'
import type { Role } from '../lib/supabase'
import { Buddy } from '../components/Buddy'

export function Splash() {
  return (
    <div className="min-h-svh grid place-items-center bg-bg">
      <Buddy mood="happy" size={96} />
    </div>
  )
}

/** Only signed-in users with one of the given roles may pass. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { session, profile, loading } = useAuth()
  const loc = useLocation()
  if (loading || (session && !profile)) return <Splash />
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (profile!.blocked) return <Navigate to="/blocked" replace />
  if (!roles.includes(profile!.role)) return <Navigate to={homeFor(profile!.role)} replace />
  return <Outlet />
}

/** Public pages (landing, login…) bounce signed-in users to their home. */
export function PublicOnly() {
  const { session, profile, loading } = useAuth()
  if (loading) return <Splash />
  if (session && profile) return <Navigate to={homeFor(profile.role)} replace />
  return <Outlet />
}
