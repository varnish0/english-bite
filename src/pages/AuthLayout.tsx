import type { ReactNode } from 'react'
import { Buddy, type BuddyMood } from '../components/Buddy'
import { BackButton } from '../components/ui'

export function AuthLayout({
  title,
  sub,
  mood,
  back = '/',
  children,
  footer,
  onSubmit,
}: {
  title: string
  sub: string
  mood: BuddyMood
  back?: string
  children: ReactNode
  footer: ReactNode
  onSubmit: () => void
}) {
  return (
    <div className="min-h-svh bg-bg flex flex-col px-4 sm:px-6 pt-8 sm:pt-11 pb-7">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
        className="w-full max-w-[440px] mx-auto flex-1 flex flex-col gap-[22px]"
      >
        <BackButton to={back} />
        <div className="flex items-end gap-3.5">
          <div className="flex-1">
            <h1 className="m-0 font-head font-black text-[30px] leading-[1.1]">{title}</h1>
            <p className="mt-1.5 mb-0 text-muted text-base">{sub}</p>
          </div>
          <Buddy kind="dog" mood={mood} size={84} />
        </div>
        {children}
        <div className="mt-auto flex flex-col gap-3.5 items-center">{footer}</div>
      </form>
    </div>
  )
}
