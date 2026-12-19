import { AlertCircle, AlertTriangle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const tone: Record<'bad' | 'warn', { icon: LucideIcon; cls: string }> = {
  bad: { icon: AlertCircle, cls: 'border-[color-mix(in_srgb,var(--bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--bad)_8%,var(--bg))] [&>svg]:text-bad' },
  warn: { icon: AlertTriangle, cls: 'border-[color-mix(in_srgb,var(--warn)_40%,transparent)] bg-[color-mix(in_srgb,var(--warn)_8%,var(--bg))] [&>svg]:text-warn' },
}

/** Inline banner for a problem area. Says what happened, what it means, and carries the fix. */
export function Banner({ status, children, action }: { status: 'bad' | 'warn'; children: ReactNode; action?: ReactNode }) {
  const { icon: Icon, cls } = tone[status]
  return (
    <div role={status === 'bad' ? 'alert' : 'status'} className={cn('flex items-start gap-3 rounded-md border px-3.5 py-3 text-[14px]', cls)}>
      <Icon size={18} strokeWidth={2} className="mt-px flex-none" aria-hidden />
      <div className="flex-1">{children}</div>
      {action}
    </div>
  )
}
