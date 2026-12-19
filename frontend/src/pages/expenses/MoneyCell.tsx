import { formatMoney, formatRate } from '@/lib/format'
import type { Expense } from '@/api/types'

/** CAD at entry as the figure. A foreign entry gets a grey second line with the original amount and rate;
 *  hover or focus shows original, rate, CAD at entry and CAD today (design_system 8). */
export function MoneyCell({ e, todayRate, showToday }: { e: Expense; todayRate: number; showToday: boolean }) {
  const sign = e.type === 'refund' ? '+' : ''
  const foreign = e.currency !== 'CAD'
  const today = e.amountCad && foreign ? (e.amount * todayRate) : e.amountCad
  return (
    <div className="text-right">
      <div className="amt font-medium tabular-nums">{sign}{formatMoney(e.amountCad)}</div>
      {foreign && (
        <span className="group relative inline-block cursor-help text-[12px] tabular-nums text-ink-3 underline decoration-dotted underline-offset-2" tabIndex={0}>
          {formatMoney(e.amount, { currency: e.currency })} · {formatRate(e.rate)}
          <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-[60] mt-1 hidden min-w-[190px] rounded-md border border-line-strong bg-bg px-[11px] py-2 text-left text-[12.5px] text-ink no-underline shadow-[var(--shadow-pop)] group-hover:block group-focus:block">
            <Row k="Original" v={formatMoney(e.amount, { currency: e.currency })} />
            <Row k="Rate" v={e.rate.toFixed(4)} />
            <Row k="CAD at entry" v={formatMoney(e.amountCad)} />
            <Row k="CAD today" v={formatMoney(today)} />
          </span>
        </span>
      )}
      {showToday && <div className="text-[12px] tabular-nums text-ink-3">today {formatMoney(today)}</div>}
    </div>
  )
}
const Row = ({ k, v }: { k: string; v: string }) => (
  <span className="flex justify-between gap-4"><span className="text-ink-2">{k}</span><span className="font-semibold tabular-nums">{v}</span></span>
)
