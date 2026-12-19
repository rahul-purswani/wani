import type { ReactNode } from 'react'
import { formatMoney } from '@/lib/format'

/** A simple horizontal bar row: label (or icon), bar in the page colour, amount. Used where a chart would be overkill. */
export function BarRow({ label, value, max, note, labelWidth = 140 }: { label: ReactNode; value: number; max: number; note?: ReactNode; labelWidth?: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) * 100 : 0
  return (
    <div className="grid items-center gap-3 py-1.5" style={{ gridTemplateColumns: `${labelWidth}px minmax(40px, 1fr) auto` }}>
      <span className="truncate">{label}</span>
      <div className="h-[14px] rounded-sm bg-panel-2" aria-hidden>
        <div className="h-full rounded-[4px] bg-role" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-right tabular-nums">
        {formatMoney(value, { decimals: 0 })}
        {note && <span className="ml-2 text-[12.5px] text-ink-3">{note}</span>}
      </span>
    </div>
  )
}
