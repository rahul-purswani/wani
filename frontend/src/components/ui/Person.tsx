import { Users } from 'lucide-react'
import { usePeople, type PersonId } from '@/lib/people'
import { cn } from '@/lib/utils'

/** People are icons, never colours: 22px neutral circle plus the name (section 9). */
export function Person({ id, showName = true, className }: { id: PersonId; showName?: boolean; className?: string }) {
  const p = usePeople().find((x) => x.id === id)
  if (!p) return null
  return (
    <span className={cn('inline-flex items-center gap-[7px]', className)}>
      <span
        aria-hidden={showName}
        aria-label={showName ? undefined : p.name}
        className="grid size-[22px] place-items-center rounded-full border border-line bg-panel-2 text-[13px] leading-none"
      >
        {p.glyph ?? <Users size={13} strokeWidth={1.8} className="text-ink-2" />}
      </span>
      {showName && <span>{p.name}</span>}
    </span>
  )
}
