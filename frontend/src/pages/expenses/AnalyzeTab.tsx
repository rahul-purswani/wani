import { AlertCircle, AlertTriangle, ArrowDown, ArrowUp, Check, Minus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIncomeData } from '@/api/income'
import type { ExpenseData } from '@/api/types'
import { BarRow } from '@/components/ui/BarRow'
import { Block } from '@/components/ui/Block'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Person } from '@/components/ui/Person'
import { Segmented } from '@/components/ui/Segmented'
import { hBars, stackedBars, timeBars } from '@/charts/builders'
import { Chart } from '@/charts/Chart'
import { todayISO } from '@/lib/dates'
import {
  biggestChanges, budgetRows, bucketTotals, buckets, counted, groupSum, projections, sum, within,
  type BudgetStatus, type WhoFilter,
} from '@/lib/expenseStats'
import { formatDate, formatMoney, formatPace, formatPercent } from '@/lib/format'
import { countedOther, countedPay, expectedMonthlyNet, otherWithin, payWithin, totals } from '@/lib/incomeStats'
import { usePeople } from '@/lib/people'
import { previousSpan, RANGES, spanDays, spanFor, type RangeKey } from '@/lib/ranges'
import { cn } from '@/lib/utils'

type Dim = 'subcategory' | 'category' | 'merchant' | 'account'
const DIMS: { value: Dim; label: string }[] = [
  { value: 'subcategory', label: 'Subcategory' }, { value: 'category', label: 'Category' },
  { value: 'merchant', label: 'Merchant' }, { value: 'account', label: 'Account or card' },
]
const DRILL_KEY: Partial<Record<Dim, string>> = { subcategory: 'sub', category: 'cat', merchant: 'merchant' }

export function AnalyzeTab({ data }: { data: ExpenseData }) {
  const [params, setParams] = useSearchParams()
  const people = usePeople()
  const income = useIncomeData()
  const today = todayISO()
  const range = (params.get('range') as RangeKey) || '3m'
  const who = (params.get('who') ?? 'all') as WhoFilter
  const [dim, setDim] = useState<Dim>('subcategory')

  const span = spanFor(range, today)
  const prev = previousSpan(span, range)
  const all = useMemo(() => counted(data, who), [data, who])
  const cur = useMemo(() => within(all, span), [all, span.start, span.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const before = useMemo(() => within(all, prev), [all, prev.start, prev.end]) // eslint-disable-line react-hooks/exhaustive-deps
  const total = sum(cur)
  const prevTotal = sum(before)
  const days = spanDays(span)
  const months = days / 30.4375

  const setRange = (r: RangeKey) => setParams((p) => { const n = new URLSearchParams(p); n.set('range', r); return n }, { replace: true })
  const drillTo = (name: string) => {
    const key = DRILL_KEY[dim]
    if (!key) return
    setParams((p) => { const n = new URLSearchParams(p); n.set('tab', 'log'); n.set(key, name); return n })
  }

  const byDim = groupSum(cur, (e) => e[dim]).slice(0, 10)
  const bk = buckets(span)
  const series = bucketTotals(cur, bk.items)
  const avg = series.length ? series.reduce((a, b) => a + b, 0) / series.length : 0
  const changes = biggestChanges(cur, before)
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase()

  const delta = prevTotal ? (total - prevTotal) / prevTotal : null
  const byWho = people.map((p) => ({ p, v: sum(cur.filter((e) => e.who === p.id)) }))
  const fixed = sum(cur.filter((e) => e.fixedRuleId))
  const variable = total - fixed

  // Basic living cost
  const basicSubs = new Set(data.settings.subcategories.filter((s) => s.basicLiving).map((s) => s.name))
  const basicCur = cur.filter((e) => basicSubs.has(e.subcategory))
  const basicTotal = sum(basicCur)
  const basicPrev = sum(before.filter((e) => basicSubs.has(e.subcategory)))
  const basicPerMonth = months >= 0.9 ? basicTotal / months : null
  const basicBySub = groupSum(basicCur, (e) => e.subcategory)

  // Net income for the same range, from the Income page (paycheques and other income, confirmed only)
  const incomeWho = who === 'me' || who === 'wife' ? who : 'all'
  const incTotals = totals(payWithin(countedPay(income, incomeWho), span), otherWithin(countedOther(income, incomeWho), span))
  const netPerMonth = (incTotals.net + incTotals.other) / months
  const expectedNet = expectedMonthlyNet(income, incomeWho)

  const budget = budgetRows(data, today, who)
  const proj = projections(data, today)
  const monthName = (m: string) => new Intl.DateTimeFormat('en-CA', { month: 'short' }).format(new Date(`${m}-15T12:00:00`))

  const hasData = cur.length > 0

  return (
    <div>
      <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
        {RANGES.map((r) => <Chip key={r.key} pressed={r.key === range} onClick={() => setRange(r.key)}>{r.label}</Chip>)}
      </div>
      <p className="mt-3 text-[15px] [font-variant-numeric:lining-nums_proportional-nums]">
        {hasData
          ? <>You spent <b>{formatMoney(total, { decimals: 0 })}</b> in {rangeLabel} ({formatDate(span.start)} to {formatDate(span.end)}).{' '}
            {delta !== null && <span className="text-ink-2">That is {formatPercent(Math.abs(delta))} {delta >= 0 ? 'more' : 'less'} than the {days} days before.</span>}</>
          : 'Nothing logged in this range yet.'}
      </p>

      {!hasData ? (
        <div className="mt-6"><EmptyState title="No spending in this range" body="Pick a longer range, or add expenses on the Log tab." /></div>
      ) : (
        <>
          <Block title="Where the money goes" id="where" aside={
            <Segmented<Dim> label="Group by" value={dim} onChange={setDim} options={DIMS} />
          }>
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-10 max-[980px]:grid-cols-1">
              <div>
                <Chart
                  height={Math.max(180, byDim.length * 30)} label={`Spending in ${rangeLabel} by ${DIMS.find((d) => d.value === dim)!.label.toLowerCase()}: ${byDim.map(([n, v]) => `${n} ${formatMoney(v, { decimals: 0 })}`).join(', ')}`}
                  build={(t) => hBars(t, byDim)}
                  table={{ head: [DIMS.find((d) => d.value === dim)!.label, 'Spent'], rows: byDim.map(([n, v]) => [n, formatMoney(v)]) }}
                  onBarClick={DRILL_KEY[dim] ? drillTo : undefined}
                />
                {DRILL_KEY[dim] && <p className="mt-1 text-[12.5px] text-ink-3">Click a bar to see the entries behind it.</p>}
              </div>
              <div className="flex flex-col gap-6">
                <div>
                  <h3 className="mb-1 text-[15px] font-semibold">Who spent what</h3>
                  {byWho.map(({ p, v }) => <BarRow key={p.id} labelWidth={96} label={<Person id={p.id} />} value={v} max={Math.max(...byWho.map((x) => x.v))} />)}
                </div>
                <div>
                  <h3 className="mb-1 text-[15px] font-semibold">Fixed and variable</h3>
                  <BarRow labelWidth={96} label="Fixed" value={fixed} max={Math.max(fixed, variable)} note={total ? formatPercent(fixed / total) : undefined} />
                  <BarRow labelWidth={96} label="Variable" value={variable} max={Math.max(fixed, variable)} note={total ? formatPercent(variable / total) : undefined} />
                </div>
              </div>
            </div>
          </Block>

          <Block title="Over time" id="time">
            <Chart
              label={`Spending per ${bk.kind}, average ${formatMoney(avg, { decimals: 0 })}`}
              build={(t) => timeBars(t, bk.items.map((b) => b.label), series, avg, `Usual ${bk.kind} ${formatMoney(avg, { decimals: 0 })}`)}
              table={{ head: [bk.kind === 'week' ? 'Week starting' : 'Month', 'Spent'], rows: bk.items.map((b, i) => [b.label, formatMoney(series[i])]) }}
            />
            {bk.kind === 'week' && series.length > 1 && (
              <p className="mt-2 max-w-[80ch] text-[15px]">
                The latest week was {formatMoney(series[series.length - 1], { decimals: 0 })}, against a usual week of {formatMoney(avg, { decimals: 0 })}.
              </p>
            )}
            <h3 className="mb-1 mt-6 text-[15px] font-semibold">What changed most</h3>
            {changes.length === 0 ? <p className="text-ink-2">Not enough earlier spending to compare with.</p> : (
              <ul className="max-w-[560px]">
                {changes.map((c) => (
                  <li key={c.name} className="flex items-center justify-between border-t border-line py-1.5 first:border-t-0">
                    <span className="inline-flex items-center gap-2">
                      {c.delta > 0 ? <ArrowUp size={14} strokeWidth={2} aria-hidden /> : <ArrowDown size={14} strokeWidth={2} aria-hidden />}
                      {c.name}
                    </span>
                    <span className="tabular-nums">
                      {formatMoney(c.delta, { decimals: 0, signed: true })}
                      <span className="ml-2 text-[12.5px] text-ink-3">{c.delta > 0 ? 'more' : 'less'} than before</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Block>

          <Block title="Basic living cost" id="basic">
            <p className="max-w-[80ch] text-[15px]">
              {basicPerMonth !== null
                ? <>We spend about <b>{formatMoney(basicPerMonth, { decimals: 0 })} a month</b> on the essentials, {formatMoney(basicTotal, { decimals: 0 })} in total.
                  {' '}{netPerMonth > 0 ? <>That is about {formatPercent(basicPerMonth / netPerMonth)} of our net income.</> : 'There is no income logged in this range to compare with.'}</>
                : <>Essentials came to <b>{formatMoney(basicTotal, { decimals: 0 })}</b>. Pick a month or longer to see a monthly average.</>}
              {' '}{basicPrev > 0 && <span className="text-ink-2">The period before was {formatMoney(basicPrev, { decimals: 0 })}.</span>}
            </p>
            <div className="mt-3 max-w-[560px]">
              {basicBySub.map(([n, v]) => <BarRow key={n} label={n} value={v} max={basicBySub[0][1]} />)}
            </div>
            <p className="mt-2 text-[12.5px] text-ink-3">Counts {[...basicSubs].join(', ')}. You can change this list in category settings, once that exists.</p>
          </Block>
        </>
      )}

      <Block title="Against the budget" id="budget" aside={<span className="text-[13px] text-ink-3">This month, {formatPace(budget.day, budget.days)}</span>}>
        <div>
          {budget.rows.map((r) => <BudgetLine key={r.name} r={r} pace={budget.pace} />)}
        </div>
        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-3">
          <span aria-hidden className="inline-block h-3 w-[2px] bg-ink" /> Where we should be by today, {budget.day} days in. Fixed costs like rent show Paid or Due instead.
        </p>
      </Block>

      <Block title="Coming months" id="proj">
        <Chart
          label={`Expected spending next six months: ${proj.months.map((m, i) => `${monthName(m)} ${formatMoney(proj.fixed[i] + proj.planned[i], { decimals: 0 })}`).join(', ')}`}
          build={(t) => stackedBars(t, proj.months.map(monthName), ['Fixed expenses', proj.fixed], ['Planned expenses', proj.planned])}
          table={{ head: ['Month', 'Fixed', 'Planned', 'Total'], rows: proj.months.map((m, i) => [monthName(m), formatMoney(proj.fixed[i]), formatMoney(proj.planned[i]), formatMoney(proj.fixed[i] + proj.planned[i])]) }}
        />
        <p className="mt-2 text-[14px]">Expected take-home is about <b>{formatMoney(expectedNet, { decimals: 0 })}</b> a month from the pay schedules, to compare with the months above.</p>
      </Block>
    </div>
  )
}

const STATUS: Record<BudgetStatus, { word: string; icon: typeof Check; cls: string }> = {
  paid: { word: 'Paid', icon: Check, cls: 'text-good' },
  due: { word: 'Due', icon: Minus, cls: 'text-ink-2' },
  'on-track': { word: 'On track', icon: Check, cls: 'text-good' },
  ahead: { word: 'Ahead of pace', icon: AlertTriangle, cls: 'text-warn' },
  over: { word: 'Over', icon: AlertCircle, cls: 'text-bad' },
}

function BudgetLine({ r, pace }: { r: ReturnType<typeof budgetRows>['rows'][number]; pace: number }) {
  const s = STATUS[r.status]
  const Icon = s.icon
  const pct = r.budget ? Math.min(r.spent / r.budget, 1) * 100 : 0
  const fill = r.status === 'over' ? 'var(--bad)' : r.status === 'ahead' ? 'var(--warn)' : r.status === 'due' ? 'var(--neutral)' : 'var(--good)'
  return (
    <div className="grid grid-cols-[140px_1fr_150px_150px] items-center gap-3 border-t border-line py-2 first:border-t-0 max-[780px]:grid-cols-[110px_1fr_auto]">
      <span>{r.name}</span>
      <div className="relative h-[10px] rounded-sm bg-panel-2" aria-hidden>
        <div className="h-full rounded-sm" style={{ width: `${pct}%`, background: fill }} />
        {!r.fixed && <span className="absolute -top-[3px] h-4 w-[2px] bg-ink" style={{ left: `${pace * 100}%` }} />}
      </div>
      <span className="text-right tabular-nums">
        {formatMoney(r.spent, { decimals: 0 })} <span className="text-ink-3">/ {formatMoney(r.budget, { decimals: 0 })}</span>
      </span>
      <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-medium max-[780px]:hidden', s.cls)}>
        <Icon size={14} strokeWidth={2} aria-hidden />
        {r.overBy ? `${formatMoney(r.overBy, { decimals: 0 })} over` : s.word}
      </span>
    </div>
  )
}
