import { CalendarClock, Landmark, Wallet } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useIncomeData } from '@/api/income'
import { PageFrame } from '@/app/PageFrame'
import { Chip } from '@/components/ui/Chip'
import { Person } from '@/components/ui/Person'
import { Tile } from '@/components/ui/Tile'
import { AREAS } from '@/lib/areas'
import { todayISO } from '@/lib/dates'
import { formatMoney, formatPercent } from '@/lib/format'
import { countedOther, countedPay, otherWithin, payWithin, totals, type EarnerFilter } from '@/lib/incomeStats'
import { previousSpan, spanFor } from '@/lib/ranges'
import { AnalyzeTab } from './AnalyzeTab'
import { LogTab } from './LogTab'

export default function IncomePage() {
  const data = useIncomeData()
  const [params, setParams] = useSearchParams()
  const who = (params.get('who') ?? 'all') as EarnerFilter
  const today = todayISO()
  const hue = AREAS.income.hue

  // Key numbers: last 6 months, like the Summary page
  const span = spanFor('6m', today)
  const prev = previousSpan(span, '6m')
  const pay = countedPay(data, who), oth = countedOther(data, who)
  const t = totals(payWithin(pay, span), otherWithin(oth, span))
  const tp = totals(payWithin(pay, prev), otherWithin(oth, prev))
  const delta = tp.income ? (t.income - tp.income) / tp.income : null
  const pending = data.paycheques.filter((p) => !p.deleted && p.status === 'pending' && (who === 'all' || p.who === who)).length
  const rate = t.gross ? t.deductions / t.gross : 0

  const says = (
    <>
      Over the last 6 months we earned <b>{formatMoney(t.income, { decimals: 0 })}</b> and took home <b>{formatMoney(t.net + t.other, { decimals: 0 })}</b>.
      {pending > 0 && <> {pending} paycheque{pending === 1 ? ' is' : 's are'} still waiting to be confirmed.</>}
    </>
  )
  const setWho = (w: EarnerFilter) => setParams((p) => { const n = new URLSearchParams(p); if (w === 'all') n.delete('who'); else n.set('who', w); return n }, { replace: true })

  return (
    <PageFrame
      area="income"
      sentence="Log each paycheque with its deductions, and see where the pay goes."
      tiles={
        <>
          <Tile to="/income?tab=analyze" icon={Wallet} hue={hue} label="Gross income" value={formatMoney(t.income, { decimals: 0 })}
            note={delta === null ? 'Last 6 months' : `${delta >= 0 ? '+' : '−'}${formatPercent(Math.abs(delta))} vs previous 6 months`} />
          <Tile to="/income?tab=analyze" icon={Landmark} hue={hue} label="Take-home" value={formatMoney(t.net + t.other, { decimals: 0 })}
            note={`${formatPercent(1 - rate)} of gross pay`} />
          <Tile to="/income?tab=analyze" icon={CalendarClock} hue={hue} label="Tax and deductions" value={formatMoney(t.deductions, { decimals: 0 })}
            note={`${formatPercent(rate)} of gross pay`} />
        </>
      }
      says={says}
    >
      {(tab) => (
        <>
          <div role="group" aria-label="Whose income" className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-ink-2">Show</span>
            <Chip pressed={who === 'all'} onClick={() => setWho('all')}>Both of us</Chip>
            {(['me', 'wife'] as const).map((id) => <Chip key={id} pressed={who === id} onClick={() => setWho(id)}><Person id={id} /></Chip>)}
          </div>
          {tab === 'log' ? <LogTab data={data} /> : <AnalyzeTab data={data} />}
        </>
      )}
    </PageFrame>
  )
}
