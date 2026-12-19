import { motion } from 'motion/react'
import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { cn } from '@/lib/utils'

export type TabKey = 'log' | 'analyze'
const TABS: { key: TabKey; label: string; hint: string }[] = [
  { key: 'log', label: 'Log', hint: 'L' },
  { key: 'analyze', label: 'Analyze', hint: 'A' },
]

/** Current tab lives in the URL (?tab=log). Pages open on Analyze. `L` and `A` switch (off while typing). */
export function useTab(): [TabKey, (t: TabKey) => void] {
  const [params, setParams] = useSearchParams()
  const tab: TabKey = params.get('tab') === 'log' ? 'log' : 'analyze'
  const set = (t: TabKey) => setParams((p) => { const n = new URLSearchParams(p); n.set('tab', t); return n }, { replace: true })
  const setRef = useRef(set)
  useEffect(() => { setRef.current = set })

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement
      if (el.closest('input,textarea,select,[contenteditable="true"]')) return
      if (document.querySelector('dialog[open],[aria-modal="true"]')) return
      if (e.key === 'l' || e.key === 'L') setRef.current('log')
      if (e.key === 'a' || e.key === 'A') setRef.current('analyze')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return [tab, set]
}

/** Underline tabs. Real tablist with arrow-key movement; the underline slides with Motion. */
export function PageTabs({ value, onChange }: { value: TabKey; onChange: (t: TabKey) => void }) {
  const id = useId()
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const i = TABS.findIndex((t) => t.key === value)
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length
    onChange(TABS[next].key)
    document.getElementById(`${id}-${TABS[next].key}`)?.focus()
  }
  return (
    <div role="tablist" aria-label="Log or analyze" onKeyDown={onKeyDown} className="flex gap-[22px] border-b border-line">
      {TABS.map((t) => {
        const selected = t.key === value
        return (
          <button
            key={t.key} id={`${id}-${t.key}`} role="tab" aria-selected={selected}
            tabIndex={selected ? 0 : -1} onClick={() => onChange(t.key)} title={`${t.label} (${t.hint})`}
            className={cn('relative cursor-pointer py-2 text-[14px] font-medium touch-manipulation', selected ? 'text-ink' : 'text-ink-2 hover:text-ink')}
          >
            {t.label}
            {selected && <motion.span layoutId={`${id}-underline`} className="absolute inset-x-0 -bottom-px h-0.5 bg-role" transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }} />}
          </button>
        )
      })}
    </div>
  )
}
