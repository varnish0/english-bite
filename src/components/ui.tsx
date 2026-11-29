import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, WarningCircle } from '@phosphor-icons/react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white shadow-[0_5px_0_var(--primary-dk)] active:shadow-none active:translate-y-[5px]',
  secondary:
    'bg-surface text-indigo-ink border-2 border-line shadow-[0_5px_0_var(--line)] active:shadow-none active:translate-y-[5px]',
  ghost: 'bg-transparent text-primary-ink hover:bg-primary-soft',
  danger: 'bg-err text-white shadow-[0_5px_0_var(--err-dk)] active:shadow-none active:translate-y-[5px]',
}

export function Button({
  variant = 'primary',
  loading,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  const chunky = variant !== 'ghost'
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`min-h-14 px-6 rounded-2xl font-head font-black transition-transform cursor-pointer
        disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0
        ${chunky ? 'text-[17px] tracking-[.04em] uppercase' : 'text-[15px] min-h-11 px-4 rounded-xl'}
        ${VARIANTS[variant]} ${className}`}
    >
      {loading ? 'One moment…' : children}
    </button>
  )
}

export function TextField({
  label,
  error,
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string | null }) {
  return (
    <label className={`flex flex-col gap-1.5 font-head font-extrabold text-sm ${className}`}>
      {label}
      <input
        {...rest}
        className={`min-h-14 px-4 rounded-2xl border-2 bg-surface font-body font-medium text-[17px] outline-none
          focus:border-indigo ${error ? 'border-err' : 'border-line'}`}
      />
      {error && (
        <span className="flex items-center gap-1.5 text-err-ink text-sm font-body font-semibold">
          <WarningCircle weight="fill" /> {error}
        </span>
      )}
    </label>
  )
}

export function BackButton({ to }: { to?: string }) {
  const nav = useNavigate()
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={() => (to ? nav(to) : nav(-1))}
      className="w-12 h-12 rounded-[14px] border-2 border-line bg-surface grid place-items-center cursor-pointer shadow-[0_3px_0_var(--line)]"
    >
      <ArrowLeft weight="bold" size={20} />
    </button>
  )
}

export function Notice({ tone = 'ok', icon, children }: { tone?: 'ok' | 'err' | 'warn'; icon?: ReactNode; children: ReactNode }) {
  const tones = { ok: 'bg-ok-soft text-ok-ink', err: 'bg-err-soft text-err-ink', warn: 'bg-warn-soft text-warn-ink' }
  return (
    <div role={tone === 'err' ? 'alert' : 'status'} className={`p-4 rounded-[18px] flex gap-3 items-start text-[15px] ${tones[tone]}`}>
      {icon}
      <div>{children}</div>
    </div>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <span className="font-head font-black tracking-[-.01em] whitespace-nowrap" style={{ fontSize: size }}>
      English Bite
    </span>
  )
}
