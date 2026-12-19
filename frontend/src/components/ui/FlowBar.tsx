import { useState } from 'react'
import { formatMoney, formatPercent } from '@/lib/format'

export interface Segment {
  label: string
  value: number
  /** CSS colour, e.g. var(--ded1). Omit for the outlined "not assigned" segment. */
  color?: string
  group?: string
}

/** One segmented bar (40px, 2px gaps, 6px outer radius) with a legend of amount and share. Hovering one dims the rest to 50%. */
export function FlowBar({ segments, label }: { segments: Segment[]; label: string }) {
  const [active, setActive] = useState<number | null>(null)
  const total = segments.reduce((a, s) => a + Math.max(s.value, 0), 0)
  const groups = segments.reduce<string[]>((acc, s) => (s.group && !acc.includes(s.group) ? [...acc, s.group] : acc), [])
  if (total <= 0) return null
  return (
    <div>
      <div className="mb-1 flex gap-0.5 text-[12.5px] text-ink-2" aria-hidden>
        {groups.map((g) => {
          const v = segments.filter((s) => s.group === g).reduce((a, s) => a + s.value, 0)
          return <span key={g} style={{ width: `${(v / total) * 100}%` }} className="truncate">{g}</span>
        })}
      </div>
      <div role="img" aria-label={label} className="flex h-10 gap-0.5 overflow-hidden rounded-md">
        {segments.filter((s) => s.value > 0).map((s, i) => (
          <div
            key={s.label} title={`${s.label}: ${formatMoney(s.value, { decimals: 0 })}`}
            onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            className="transition-opacity duration-100"
            style={{
              width: `${(s.value / total) * 100}%`, opacity: active === null || active === i ? 1 : 0.5,
              ...(s.color ? { background: s.color } : { boxShadow: 'inset 0 0 0 1.5px var(--ink-3)' }),
            }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[13.5px]">
        {segments.map((s, i) => (
          <li key={s.label} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} className="flex items-center gap-2 tabular-nums">
            <span aria-hidden className="size-2.5 rounded-[3px]" style={s.color ? { background: s.color } : { boxShadow: 'inset 0 0 0 1.5px var(--ink-3)' }} />
            <span>{s.label}</span>
            <b className="font-semibold">{formatMoney(s.value, { decimals: 0 })}</b>
            <span className="text-ink-3">{formatPercent(s.value / total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
