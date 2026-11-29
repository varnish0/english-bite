import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import type { Icon } from '@phosphor-icons/react'
import { Moon, Sun, SignOut } from '@phosphor-icons/react'
import { useAuth } from '../auth/AuthProvider'
import { useTheme } from '../lib/theme'
import { initials } from '../lib/classStyle'
import { Buddy } from './Buddy'

export type NavItem = { to: string; label: string; icon: Icon; end?: boolean; soon?: boolean }

function navClass(active: boolean) {
  return `min-h-12 px-3 flex items-center gap-3 rounded-[14px] border-2 font-head font-extrabold text-[15px] no-underline hover:no-underline whitespace-nowrap
    ${active ? 'border-primary bg-primary-soft text-primary-ink' : 'border-transparent text-muted hover:bg-surface-2'}`
}

function NavEntry({ item, compact }: { item: NavItem; compact?: boolean }) {
  const Ico = item.icon
  if (item.soon)
    return (
      <span className={`${navClass(false)} opacity-50 cursor-default`} title="Coming soon">
        <Ico size={22} weight="bold" />
        {!compact && (
          <>
            {item.label}
            <span className="ml-auto text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-surface-2">soon</span>
          </>
        )}
      </span>
    )
  return (
    <NavLink to={item.to} end={item.end} className={({ isActive }) => navClass(isActive)}>
      {({ isActive }) => (
        <>
          <Ico size={22} weight={isActive ? 'fill' : 'bold'} />
          {!compact && item.label}
        </>
      )}
    </NavLink>
  )
}

/** Sidebar layout for the teacher and admin panels (desktop first, top bar on small screens). */
export function StaffShell({ role, nav }: { role: 'Teacher' | 'Admin'; nav: NavItem[] }) {
  const { profile, session, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const roleColor = role === 'Admin' ? 'text-primary-ink' : 'text-indigo-ink'

  return (
    <div className="min-h-svh bg-bg lg:flex">
      <aside className="hidden lg:flex w-64 shrink-0 sticky top-0 h-svh px-3.5 py-6 bg-surface border-r-2 border-line flex-col gap-1">
        <div className="flex items-center gap-2.5 px-2 pb-5">
          <Buddy kind={profile!.buddy} size={38} />
          <div>
            <div className="font-head font-black text-[19px] leading-none">English Bite</div>
            <div className={`font-head font-extrabold text-[11px] tracking-[.08em] uppercase mt-1 ${roleColor}`}>{role}</div>
          </div>
        </div>
        {nav.map((n) => (
          <NavEntry key={n.to} item={n} />
        ))}
        <div className="mt-auto flex flex-col gap-2">
          <button
            onClick={toggle}
            className="min-h-11 px-3 flex items-center gap-2.5 rounded-[14px] border-2 border-line font-head font-extrabold text-[13px] cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={18} weight="bold" /> : <Moon size={18} weight="bold" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <div className="flex items-center gap-2.5 pt-2.5 px-2 border-t-2 border-line">
            <div className="w-[38px] h-[38px] shrink-0 rounded-full bg-indigo text-white grid place-items-center font-head font-black text-sm">
              {initials(profile!.full_name || session!.user.email || '?')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-head font-extrabold text-sm truncate">{profile!.full_name || 'You'}</div>
              <div className="text-xs text-muted truncate">{session!.user.email}</div>
            </div>
            <button onClick={signOut} aria-label="Log out" title="Log out" className="w-9 h-9 grid place-items-center rounded-xl hover:bg-surface-2 cursor-pointer text-muted">
              <SignOut size={18} weight="bold" />
            </button>
          </div>
        </div>
      </aside>

      {/* small screens: top bar + horizontal nav */}
      <header className="lg:hidden sticky top-0 z-20 bg-surface border-b-2 border-line">
        <div className="flex items-center gap-2 px-4 pt-3">
          <Buddy kind={profile!.buddy} size={32} />
          <span className="font-head font-black text-lg">English Bite</span>
          <span className={`font-head font-extrabold text-[11px] tracking-[.08em] uppercase ${roleColor}`}>{role}</span>
          <button onClick={toggle} aria-label="Toggle dark mode" className="ml-auto w-10 h-10 grid place-items-center rounded-xl cursor-pointer">
            {theme === 'dark' ? <Sun size={20} weight="bold" /> : <Moon size={20} weight="bold" />}
          </button>
          <button onClick={signOut} aria-label="Log out" className="w-10 h-10 grid place-items-center rounded-xl cursor-pointer">
            <SignOut size={20} weight="bold" />
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
          {nav.map((n) => (
            <NavEntry key={n.to} item={n} />
          ))}
        </nav>
      </header>

      <main className="flex-1 min-w-0 px-4 sm:px-[clamp(20px,3vw,48px)] pt-6 lg:pt-8 pb-16">
        <Outlet />
      </main>
    </div>
  )
}

/** Student layout: sidebar on desktop, bottom tab bar on phones. */
export function StudentShell({ nav }: { nav: NavItem[] }) {
  const { profile } = useAuth()
  useTheme()
  return (
    <div className="min-h-svh bg-bg lg:flex">
      <aside className="hidden lg:flex w-62 shrink-0 sticky top-0 h-svh px-4 py-7 bg-surface border-r-2 border-line flex-col gap-1.5">
        <div className="flex items-center gap-2.5 px-2 pb-6">
          <Buddy kind={profile!.buddy} size={36} />
          <span className="font-head font-black text-xl">English Bite</span>
        </div>
        {nav.map((n) => (
          <NavEntry key={n.to} item={n} />
        ))}
      </aside>
      <main className="flex-1 min-w-0 pb-28 lg:pb-10">
        <Outlet />
      </main>
      <nav className="lg:hidden fixed inset-x-0 bottom-0 z-20 h-[76px] px-3 pb-3 bg-surface border-t-2 border-line grid grid-cols-3 gap-2 items-center">
        {nav.map((n) => (
          <BottomTab key={n.to} item={n} />
        ))}
      </nav>
    </div>
  )
}

function BottomTab({ item }: { item: NavItem }) {
  const Ico = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `h-[54px] rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 font-head font-extrabold text-xs no-underline hover:no-underline
        ${isActive ? 'border-primary bg-primary-soft text-primary-ink' : 'border-transparent text-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          <Ico size={24} weight={isActive ? 'fill' : 'bold'} />
          {item.label}
        </>
      )}
    </NavLink>
  )
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div>
        {eyebrow && <div className="text-muted font-semibold">{eyebrow}</div>}
        <h1 className="mt-0.5 mb-0 font-head font-black text-[30px] sm:text-[36px] leading-tight">{title}</h1>
      </div>
      {children && <div className="ml-auto flex flex-wrap gap-2.5">{children}</div>}
    </div>
  )
}
