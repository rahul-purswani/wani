import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  /** Right-aligned actions: primary last */
  actions: ReactNode
}

/** Native <dialog>: focus moves in and returns, Esc closes. Only for deleting many items or a whole area. */
export function Dialog({ open, onClose, title, children, actions }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      className="m-auto w-full max-w-[440px] rounded-[10px] border-0 bg-bg p-[22px] text-ink shadow-[var(--shadow-dialog)] backdrop:bg-[var(--scrim)]"
    >
      <h2 className="text-[18px] font-semibold leading-normal tracking-[-0.01em]">{title}</h2>
      {children && <div className="mt-2 text-ink-2">{children}</div>}
      <div className="mt-5 flex justify-end gap-2">{actions}</div>
    </dialog>
  )
}
