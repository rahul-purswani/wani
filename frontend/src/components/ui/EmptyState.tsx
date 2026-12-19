import type { ReactNode } from 'react'

/** Dashed box: what will appear here, how to start, one primary button. No sad faces. */
export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong p-[26px] text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-ink-2">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
