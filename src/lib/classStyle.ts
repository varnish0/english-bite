import type { BuddyKind } from '../components/Buddy'

const STYLES: { color: string; shadow: string; buddy: BuddyKind }[] = [
  { color: 'var(--primary)', shadow: 'var(--primary-dk)', buddy: 'dog' },
  { color: 'var(--indigo)', shadow: 'var(--indigo-dk)', buddy: 'cat' },
  { color: 'var(--teal)', shadow: 'var(--teal-dk)', buddy: 'wolf' },
  { color: 'var(--warn-dk)', shadow: 'var(--warn-ink)', buddy: 'fox' },
]

/** Each class gets a colour + buddy from its position (max 4 classes). */
export const classStyle = (index: number) => STYLES[index % STYLES.length]

export const MAX_CLASSES = 4

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase()
}

const AVATARS = ['var(--primary)', 'var(--indigo)', 'var(--teal)', 'var(--warn-dk)', 'var(--ok)', 'var(--err)']
export function avatarColor(id: string) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return AVATARS[Math.abs(h) % AVATARS.length]
}

export function relativeDay(date: string | null) {
  if (!date) return 'Never'
  const d = new Date(date + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const days = Math.round((today.getTime() - d.getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 14) return '1 week ago'
  return `${Math.floor(days / 7)} weeks ago`
}
