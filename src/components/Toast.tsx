import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle } from '@phosphor-icons/react'

export function useToast() {
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(t)
  }, [toast])
  return [toast, setToast] as const
}

export function Toast({ text }: { text: string | null }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 20, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: 20, x: '-50%' }}
          className="fixed bottom-6 left-1/2 z-[60] px-4.5 py-3 rounded-2xl bg-ink text-bg font-bold shadow-xl whitespace-nowrap flex items-center gap-2"
        >
          <CheckCircle weight="fill" className="text-ok" size={20} /> {text}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
