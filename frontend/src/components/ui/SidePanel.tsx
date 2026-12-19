import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface Props { open: boolean; onClose: () => void; title: string; children: ReactNode }

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/** 440px panel from the right, for editing one entry. Focus trap, Esc closes, returns focus. */
export function SidePanel({ open, onClose, title, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)

  useEffect(() => {
    if (!open) return
    opener.current = document.activeElement
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus(), 0)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return }
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (!items.length) return
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      ;(opener.current as HTMLElement | null)?.focus?.()
    }
  }, [open, onClose])

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim" className="fixed inset-0 z-[60] bg-[var(--scrim)]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }} onClick={onClose}
          />
          <motion.div
            key="panel" ref={panel} role="dialog" aria-modal="true" aria-label={title}
            className="fixed inset-y-0 right-0 z-[70] flex w-[440px] max-w-full flex-col bg-bg shadow-[var(--shadow-panel)]"
            initial={{ x: reduce ? 0 : '100%' }} animate={{ x: 0 }} exit={{ x: reduce ? 0 : '100%' }}
            transition={{ duration: reduce ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-[18px] font-semibold tracking-[-0.01em]">{title}</h2>
              <button aria-label="Close" onClick={onClose} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-hover hover:text-ink">
                <X size={17} strokeWidth={1.8} />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
