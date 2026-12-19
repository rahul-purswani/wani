import { AlertTriangle, Check } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useExpenseData } from '@/api/expenses'
import type { IncomeData } from '@/api/incomeTypes'
import { BarRow } from '@/components/ui/BarRow'
import { Block } from '@/components/ui/Block'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { FlowBar, type Segment } from '@/components/ui/FlowBar'
import { Person } from '@/components/ui/Person'
import { hBars, lineEnd, timeBars } from '@/charts/builders'
import { Chart } from '@/charts/Chart'
import { todayISO } from '@/lib/dates'
import { buckets, counted, sum as sumExpenses, within } from '@/lib/expenseStats'
import { formatDate, formatMoney, formatPercent } from '@/lib/format'
import {
  byGroup, countedOther, countedPay, missingPaycheques, otherWithin, payWithin, totals, yearEnd, type EarnerFilter,
} from '@/lib/incomeStats'
import { previousSpan, RANGES, spanFor, type RangeKey } from '@/lib/ranges'

const GREYS = ['var(--ded1)', 'var(--ded2)', 'var(--ded3)']

export function AnalyzeTab({ data }: { data: IncomeData }) {
  const [params, setParams] = useSearchParams()
  const exp = useExpenseData()
  const today = todayISO()
  const range = (params.get('range') as RangeKey) || '6m'
  const who = (params.get('who') ?? 'all') as EarnerFilter
  const span = spanFor(range, today)
  const prev = previousSpan(span, range)

  const pay = useMemo(() => countedPay(data, who), [data, who])
  const oth = useMemo(() => countedOther(data, who), [data, who])
  const curPay = payWithin(pay, span), curOth = otherWithin(oth, span)
  const prevPay = payWithin(pay, prev), prevOth = otherWithin(oth, prev)
  const t = totals(curPay, curOth)
  const tp = totals(prevPay, prevOth)
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase()
  const setRange = (r: RangeKey) => setParams((p) => { const n = new URLSearchParams(p); n.set('range', r); return n }, { replace: true })

  const groups = byGroup(curPay)
  const effRate = t.gross ? t.deductions / t.gross : 0
  const delta = tp.income ? (t.income - tp.income) / tp.income : null
  const hasData = curPay.length > 0 || curOth.length > 0

  // Over time
  const bk = buckets(span)
  const inBucket = (date: string, b: { start: string; end: string }) => date >= b.start && date <= b.end
  const incomeSeries = bk.items.map((b) => Math.round(
    curPay.filter((p) => inBucket(p.payDate, b)).reduce((a, p) => a + p.earnings.reduce((x, l) => x + l.amount, 0), 0) +
    curOth.filter((o) => inBucket(o.date, b)).reduce((a, o) => a + o.amount, 0)))
  const avg = incomeSeries.length ? incomeSeries.reduce((a, b) => a + b, 0) / incomeSeries.length : 0
  const takeHomeRate = bk.items.map((b) => {
    const ps = curPay.filter((p) => inBucket(p.payDate, b))
    const g = ps.reduce((a, p) => a + p.earnings.reduce((x, l) => x + l.amount, 0), 0)
    return g ? Math.round((ps.reduce((a, p) => a + p.net, 0) / g) * 1000) / 10 : null
  })

  const known = takeHomeRate.filter((v): v is number => v !== null)
  const rateFloor = known.length ? Math.max(0, Math.floor(Math.min(...known) / 5) * 5 - 10) : 0

  // Where net pay goes: expenses come from the Expenses page. Savings and investments are not built yet.
  const spent = sumExpenses(within(counted(exp), span))
  const netIncome = t.net + t.other

  const segGross: Segment[] = [
    ...groups.map(([g, v], i): Segment => ({ label: g, value: v, color: GREYS[i % 3], group: 'Tax and deductions' })),
    { label: 'Take-home', value: t.net, color: 'var(--role)', group: 'What we received' },
  ]
  const segNet: Segment[] = [
    { label: 'Expenses', value: Math.min(spent, netIncome), color: 'var(--expense)', group: 'What we spent' },
    { label: 'Not yet assigned', value: Math.max(netIncome - spent, 0), group: 'Left over' },
  ]

  // By source and category
  const byPerson = (['me', 'wife'] as const).map((id) => ({
    id,
    v: curPay.filter((p) => p.who === id).reduce((a, p) => a + p.earnings.reduce((x, l) => x + l.amount, 0), 0) + curOth.filter((o) => o.who === id).reduce((a, o) => a + o.amount, 0),
  }))
  const cat = new Map<string, number>()
  for (const p of curPay) for (const l of p.earnings) cat.set(l.category, (cat.get(l.category) ?? 0) + l.amount)
  for (const o of curOth) cat.set(o.type, (cat.get(o.type) ?? 0) + o.amount)
  const byCat = [...cat].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) as [string, number][]
  const fyIncome = totals(
    payWithin(pay, spanFor('fy', today)), otherWithin(oth, spanFor('fy', today)),
  ).income

  const ye = yearEnd(data, today, who)
  const missing = missingPaycheques(data, today, who)

  return (
    <div>
      <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
        {RANGES.map((r) => <Chip key={r.key} pressed={r.key === range} onClick={() => setRange(r.key)}>{r.label}</Chip>)}
      </div>
      <p className="mt-3 text-[15px] [font-variant-numeric:lining-nums_proportional-nums]">
        {hasData ? <>We earned <b>{formatMoney(t.income, { decimals: 0 })}</b> in {rangeLabel} ({formatDate(span.start)} to {formatDate(span.end)}).{' '}
          {delta !== null && <span className="text-ink-2">That is {formatPercent(Math.abs(delta))} {delta >= 0 ? 'more' : 'less'} than the period before.</span>}</> : 'Nothing logged in this range yet.'}
        {' '}<span className="text-ink-2">So far this financial year: {formatMoney(fyIncome, { decimals: 0 })}.</span>
      </p>

      {!hasData ? (
        <div className="mt-6"><EmptyState title="No income in this range" body="Pick a longer range, or add a paycheque on the Log tab." /></div>
      ) : (
        <>
          <Block title="Where gross pay goes" id="gross">
            <FlowBar segments={segGross} label={`Gross pay ${formatMoney(t.gross, { decimals: 0 })}: ${segGross.map((s) => `${s.label} ${formatMoney(s.value, { decimals: 0 })}`).join(', ')}`} />
            <p className="mt-4 max-w-[80ch] text-[15px]">
              {formatPercent(effRate)} of gross pay went to tax and deductions, and we took home <b>{formatPercent(1 - effRate)}</b>.
            </p>
            <h3 className="mb-1 mt-5 text-[15px] font-semibold">Take-home rate over time</h3>
            <Chart
              height={200} label={`Take-home as a share of gross, per ${bk.kind}`}
              build={(tk) => lineEnd(tk, bk.items.map((b) => b.label), takeHomeRate, (n) => `${Math.round(n)}%`, rateFloor)}
              table={{ head: [bk.kind === 'week' ? 'Week starting' : 'Month', 'Take-home share'], rows: bk.items.map((b, i) => [b.label, takeHomeRate[i] === null ? '—' : `${takeHomeRate[i]}%`]) }}
            />
            <p className="mt-2 max-w-[80ch] text-[12.5px] text-ink-3">
              CPP and EI stop once each reaches its yearly maximum, so take-home rises later in the year. That is not a pay change.
            </p>
          </Block>

          <Block title="Where net pay goes" id="net">
            {who === 'all' ? (
              <>
                <FlowBar segments={segNet} label={`Net income ${formatMoney(netIncome, { decimals: 0 })}: expenses ${formatMoney(spent, { decimals: 0 })}`} />
                <p className="mt-4 max-w-[80ch] text-[15px]">
                  Of <b>{formatMoney(netIncome, { decimals: 0 })}</b> received, <b>{formatMoney(spent, { decimals: 0 })}</b> went to expenses.
                  The rest is shown as not yet assigned. Savings and investments will take their share here once those pages exist,
                  and whatever is still left is the amount to check for missing entries.
                </p>
              </>
            ) : (
              <p className="max-w-[80ch] text-[15px] text-ink-2">Spending is shared between us, so this view only makes sense for both of us together. Switch the filter to Everyone to see it.</p>
            )}
          </Block>

          <Block title="Income overview" id="overview">
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-10 max-[980px]:grid-cols-1">
              <div>
                <h3 className="mb-1 text-[15px] font-semibold">By source and category</h3>
                <Chart
                  height={Math.max(150, byCat.length * 34)} label={`Income by category: ${byCat.map(([n, v]) => `${n} ${formatMoney(v, { decimals: 0 })}`).join(', ')}`}
                  build={(tk) => hBars(tk, byCat)} table={{ head: ['Category', 'Income'], rows: byCat.map(([n, v]) => [n, formatMoney(v)]) }}
                />
              </div>
              <div>
                <h3 className="mb-1 text-[15px] font-semibold">By person</h3>
                {byPerson.map((x) => <BarRow key={x.id} labelWidth={96} label={<Person id={x.id} />} value={x.v} max={Math.max(...byPerson.map((y) => y.v))} />)}
              </div>
            </div>
            <h3 className="mb-1 mt-6 text-[15px] font-semibold">Over time</h3>
            <Chart
              label={`Gross income per ${bk.kind}, average ${formatMoney(avg, { decimals: 0 })}`}
              build={(tk) => timeBars(tk, bk.items.map((b) => b.label), incomeSeries, avg, `Usual ${bk.kind} ${formatMoney(avg, { decimals: 0 })}`)}
              table={{ head: [bk.kind === 'week' ? 'Week starting' : 'Month', 'Income'], rows: bk.items.map((b, i) => [b.label, formatMoney(incomeSeries[i])]) }}
            />
          </Block>
        </>
      )}

      <Block title="Rest of this year" id="proj" aside={<span className="text-[13px] text-ink-3">Logged so far plus the templates for the pay dates still to come</span>}>
        <p className="max-w-[80ch] text-[15px]">
          We are on track for about <b>{formatMoney(ye.gross + ye.other, { decimals: 0 })}</b> income this year: {formatMoney(ye.gross, { decimals: 0 })} gross pay,
          of which {formatMoney(ye.deductions, { decimals: 0 })} goes to tax and deductions, leaving <b>{formatMoney(ye.net, { decimals: 0 })}</b> take-home from pay.
        </p>
        <ul className="mt-3 max-w-[640px]">
          {ye.maxOut.map((m) => (
            <li key={`${m.who}${m.what}`} className="flex items-center justify-between gap-4 border-t border-line py-1.5 first:border-t-0">
              <span className="inline-flex items-center gap-2"><Person id={m.who} showName={false} /> {m.what}</span>
              <span className="tabular-nums text-ink-2">
                {m.date ? `${m.reached ? 'Reached the yearly maximum around' : 'Reaches the yearly maximum around'} ${formatDate(m.date)}` : 'Does not reach the yearly maximum this year'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12.5px] text-ink-3">
          Yearly maximums are editable settings: CPP {formatMoney(data.settings.cppMax)}, EI {formatMoney(data.settings.eiMax)}. Check them against this year's published figures.
          Previewing a raise or a changed template is not built yet.
        </p>
      </Block>

      <Block title="Checks on the data" id="checks">
        {missing.length === 0 ? (
          <p className="inline-flex items-center gap-2 text-[15px]"><Check size={16} strokeWidth={2} className="text-good" aria-hidden /> Every expected paycheque in the last year has been logged.</p>
        ) : (
          <>
            <p className="mb-2 inline-flex items-center gap-2 text-[15px]"><AlertTriangle size={16} strokeWidth={2} className="text-warn" aria-hidden /> {missing.length} expected paycheque{missing.length === 1 ? ' was' : 's were'} never logged:</p>
            <ul className="max-w-[560px]">
              {missing.slice(0, 8).map((m) => (
                <li key={m.who + m.date} className="flex items-center justify-between border-t border-line py-1.5 first:border-t-0">
                  <span className="inline-flex items-center gap-2"><Person id={m.who} showName={false} /> {m.employer}</span>
                  <span className="tabular-nums text-ink-2">{formatDate(m.date)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12.5px] text-ink-3">Add it on the Log tab if it was real. Comparing against pay-stub year-to-date totals is not built yet.</p>
          </>
        )}
      </Block>
    </div>
  )
}
