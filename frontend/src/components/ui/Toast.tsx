import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

interface ToastInput {
  /** Verb matches the button: "Expense added", "Deleted Farmers market, $86.40" */
  message: string
  /** Pass for anything that can be undone */
  onUndo?: () => void
}
interface ToastItem extends ToastInput { id: number }

const Ctx = createContext<((t: ToastInput) => void) | null>(null)
const DURATION = 6000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null)
  const idRef = useRef(0)
  const show = useCallback((t: ToastInput) => setToast({ ...t, id: ++idRef.current }), [])
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center">
        <AnimatePresence mode="wait">
          {toast && <ToastView key={toast.id} toast={toast} onDone={() => setToast(null)} />}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

function ToastView({ toast, onDone }: { toast: ToastItem; onDone: () => void }) {
  const [paused, setPaused] = useState(false)
  // Timer pauses on hover and focus
  useEffect(() => {
    if (paused) return
    const t = setTimeout(onDone, DURATION)
    return () => clearTimeout(t)
  }, [paused, onDone])

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex items-center gap-4 rounded-lg bg-ink px-4 py-[9px] text-[14px] text-bg"
    >
      <span>{toast.message}</span>
      {toast.onUndo && (
        <button
          className="cursor-pointer font-semibold underline underline-offset-2 outline-offset-2 focus-visible:outline-bg"
          onClick={() => { toast.onUndo?.(); onDone() }}
        >
          Undo
        </button>
      )}
    </motion.div>
  )
}

export function useToast() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useToast must be used inside ToastProvider')
  return v
}
