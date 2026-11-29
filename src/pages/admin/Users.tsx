import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ChalkboardTeacher, CheckCircle, Key, Lightning, MagnifyingGlass, Prohibit, Student, Users as UsersIcon } from '@phosphor-icons/react'
import { supabase, type Role } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { avatarColor, initials, relativeDay } from '../../lib/classStyle'
import { PageTitle } from '../../components/Shells'
import { Button, TextField } from '../../components/ui'
import { Toast, useToast } from '../../components/Toast'
import { Splash } from '../../auth/guards'
import { Modal } from '../teacher/Dashboard'

type U = {
  id: string
  full_name: string
  email: string
  role: Role
  blocked: boolean
  last_active: string | null
  last_sign_in_at: string | null
  created_at: string
  email_confirmed: boolean
}

type Pending =
  | { kind: 'role'; user: U; role: Role }
  | { kind: 'block'; user: U }
  | { kind: 'confirm'; user: U }
  | { kind: 'password'; user: U }

const ROLE_STYLE: Record<Role, string> = {
  admin: 'bg-primary-soft text-primary-ink',
  teacher: 'bg-indigo-soft text-indigo-ink',
  student: 'bg-teal-soft text-teal-ink',
}

/** Admin = user control only: roles, blocking, email confirmation. No classes, lessons or grades. */
export default function Users() {
  const { profile } = useAuth()
  const [users, setUsers] = useState<U[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | Role | 'blocked'>('all')
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [toast, setToast] = useToast()

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_users')
    if (error) return setError(error.message)
    setUsers(data as U[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (users ?? []).filter(
      (u) =>
        (filter === 'all' || (filter === 'blocked' ? u.blocked : u.role === filter)) &&
        (!term || u.full_name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)),
    )
  }, [users, q, filter])

  if (error) return <div className="text-err-ink font-semibold">{error}</div>
  if (!users) return <Splash />

  const weekAgo = Date.now() - 7 * 86400000
  const stats = [
    { label: 'users', value: users.length, icon: UsersIcon, color: 'var(--primary)' },
    { label: 'students', value: users.filter((u) => u.role === 'student').length, icon: Student, color: 'var(--teal)' },
    { label: 'teachers', value: users.filter((u) => u.role === 'teacher').length, icon: ChalkboardTeacher, color: 'var(--indigo)' },
    { label: 'active this week', value: users.filter((u) => u.last_active && new Date(u.last_active).getTime() >= weekAgo).length, icon: Lightning, color: 'var(--warn-dk)' },
  ]

  async function apply(p: Pending) {
    if (p.kind === 'password' && pw.length < 8) return setPwError('At least 8 characters.')
    setBusy(true)
    const { error } =
      p.kind === 'password'
        ? await supabase.rpc('admin_set_password', { target: p.user.id, new_password: pw })
        : p.kind === 'role'
        ? await supabase.rpc('admin_update_user', { target: p.user.id, new_role: p.role })
        : p.kind === 'block'
          ? await supabase.rpc('admin_update_user', { target: p.user.id, set_blocked: !p.user.blocked })
          : await supabase.rpc('admin_confirm_email', { target: p.user.id })
    setBusy(false)
    setPending(null)
    if (error) return setToast(error.message)
    setToast(
      p.kind === 'role' ? `${p.user.full_name || p.user.email} is now ${p.role === 'teacher' ? 'a teacher' : 'a student'}`
      : p.kind === 'block' ? (p.user.blocked ? 'User unblocked' : 'User blocked')
      : p.kind === 'password' ? 'New password saved'
      : 'Email confirmed',
    )
    load()
  }

  return (
    <div className="max-w-[1240px] flex flex-col gap-5">
      <PageTitle title="Users" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map(({ label, value, icon: Ico, color }) => (
          <div key={label} className="p-4 rounded-[20px] border-2 border-line bg-surface">
            <Ico weight="fill" size={26} style={{ color }} />
            <div className="font-head font-black text-[28px]">{value}</div>
            <div className="text-[13px] text-muted">{label}</div>
          </div>
        ))}
      </div>

      <section className="rounded-[24px] border-2 border-line bg-surface overflow-hidden min-w-0">
        <div className="p-4 flex flex-wrap gap-2.5 items-center border-b-2 border-line">
          <label className="flex-[1_1_220px] min-h-11 px-3.5 rounded-[14px] border-2 border-line bg-bg flex items-center gap-2 focus-within:border-indigo">
            <MagnifyingGlass weight="bold" className="text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className="flex-1 min-w-0 bg-transparent outline-none font-medium" />
          </label>
          <div className="flex p-1 rounded-[14px] border-2 border-line gap-0.5 overflow-x-auto">
            {(['all', 'student', 'teacher', 'admin', 'blocked'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`px-3 min-h-9 rounded-[10px] font-head font-extrabold text-sm capitalize whitespace-nowrap cursor-pointer ${filter === f ? 'bg-ink text-bg' : 'text-muted hover:bg-surface-2'}`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-muted font-head font-extrabold text-xs tracking-[.06em] uppercase">
                <th className="px-4 py-2.5 border-b-2 border-line">Name</th>
                <th className="px-2 py-2.5 border-b-2 border-line">Email</th>
                <th className="px-2 py-2.5 border-b-2 border-line">Role</th>
                <th className="px-2 py-2.5 border-b-2 border-line">Last active</th>
                <th className="px-2 py-2.5 border-b-2 border-line">Joined</th>
                <th className="px-4 py-2.5 border-b-2 border-line"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => {
                const me = u.id === profile!.id
                return (
                  <tr key={u.id} className={u.blocked ? 'opacity-60' : ''}>
                    <td className="px-4 py-2.5 border-b border-line">
                      <div className="flex items-center gap-2.5 whitespace-nowrap">
                        <span className="w-8 h-8 shrink-0 rounded-full text-white grid place-items-center font-head font-black text-xs" style={{ background: avatarColor(u.id) }}>
                          {initials(u.full_name || u.email)}
                        </span>
                        <b className="font-bold">{u.full_name || '—'}</b>
                        {me && <span className="text-xs text-muted">(you)</span>}
                        {u.blocked && <span className="px-2 py-0.5 rounded-full bg-err-soft text-err-ink font-head font-black text-[11px]">Blocked</span>}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 border-b border-line">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        {u.email}
                        {!u.email_confirmed && (
                          <button
                            onClick={() => setPending({ kind: 'confirm', user: u })}
                            title="Email not confirmed — click to confirm it by hand"
                            className="px-2 py-0.5 rounded-full bg-warn-soft text-warn-ink font-head font-black text-[11px] cursor-pointer"
                          >
                            unconfirmed
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 border-b border-line">
                      {me || u.role === 'admin' ? (
                        <span className={`px-2.5 py-1 rounded-full font-head font-black text-xs capitalize ${ROLE_STYLE[u.role]}`}>{u.role}</span>
                      ) : (
                        <select
                          aria-label={`Role of ${u.full_name}`}
                          value={u.role}
                          onChange={(e) => setPending({ kind: 'role', user: u, role: e.target.value as Role })}
                          className={`px-2 py-1 rounded-full font-head font-black text-xs border-0 outline-none cursor-pointer ${ROLE_STYLE[u.role]}`}
                        >
                          <option value="student">Student</option>
                          <option value="teacher">Teacher</option>
                        </select>
                      )}
                    </td>
                    <td className="px-2 py-2.5 border-b border-line text-muted whitespace-nowrap">{relativeDay(u.last_active)}</td>
                    <td className="px-2 py-2.5 border-b border-line text-muted whitespace-nowrap">
                      {new Date(u.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-2.5 border-b border-line text-right">
                      {!me && u.role !== 'admin' && (
                        <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => {
                            setPw('')
                            setPwError(null)
                            setPending({ kind: 'password', user: u })
                          }}
                          className="min-h-9 px-3 rounded-xl border-2 border-line text-indigo-ink hover:bg-indigo-soft font-head font-extrabold text-[13px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Key weight="bold" /> Password
                        </button>
                        <button
                          onClick={() => setPending({ kind: 'block', user: u })}
                          className={`min-h-9 px-3 rounded-xl border-2 font-head font-extrabold text-[13px] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${u.blocked ? 'border-ok text-ok-ink hover:bg-ok-soft' : 'border-line text-err-ink hover:bg-err-soft'}`}
                        >
                          {u.blocked ? <CheckCircle weight="bold" /> : <Prohibit weight="bold" />}
                          {u.blocked ? 'Unblock' : 'Block'}
                        </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
              {shown.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-muted">No users match that.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AnimatePresence>
        {pending && (
          <Modal
            title={
              pending.kind === 'role' ? `Make ${pending.user.full_name || pending.user.email} a ${pending.role}?`
              : pending.kind === 'block' ? `${pending.user.blocked ? 'Unblock' : 'Block'} ${pending.user.full_name || pending.user.email}?`
              : pending.kind === 'password' ? `New password for ${pending.user.full_name || pending.user.email}`
              : 'Confirm this email?'
            }
            onClose={() => setPending(null)}
          >
            {pending.kind === 'password' ? (
              <>
                <p className="m-0 text-muted">Type a new password and give it to them. They can log in with it straight away.</p>
                <TextField label="New password" type="text" autoComplete="off" autoFocus value={pw} error={pwError} placeholder="At least 8 characters" onChange={(e) => { setPw(e.target.value); setPwError(null) }} />
              </>
            ) : (
            <p className="m-0 text-muted">
              {pending.kind === 'role'
                ? pending.role === 'teacher'
                  ? 'They will get the teacher panel: create classes and lessons, assign homework and see their students’ progress.'
                  : 'They lose the teacher panel and become a regular student. Their classes and lessons stay in the database.'
                : pending.kind === 'block'
                  ? pending.user.blocked
                    ? 'They can use English Bite again.'
                    : 'They can still sign in but will only see a "your account is paused" screen. Nothing is deleted.'
                  : `Mark ${pending.user.email} as confirmed so they can log in.`}
            </p>
            )}
            <div className="flex gap-2.5 justify-end">
              <Button variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
              <Button
                variant={pending.kind === 'block' && !pending.user.blocked ? 'danger' : 'primary'}
                className="!min-h-12 !text-[15px]"
                loading={busy}
                onClick={() => apply(pending)}
              >
                {pending.kind === 'role' ? 'Change role' : pending.kind === 'block' ? (pending.user.blocked ? 'Unblock' : 'Block') : pending.kind === 'password' ? 'Save password' : 'Confirm email'}
              </Button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
      <Toast text={toast} />
    </div>
  )
}
