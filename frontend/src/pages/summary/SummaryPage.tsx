import { Check, PiggyBank, Receipt, TrendingUp, Wallet } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useExpenseData } from '@/api/expenses'
import { useIncomeData } from '@/api/income'
import { useInvestData } from '@/api/invest'
import { useSavingsData } from '@/api/savings'
import { PageFrame } from '@/app/PageFrame'
import { Block } from '@/components/ui/Block'
import { Chip } from '@/components/ui/Chip'
import { FlowBar, type Segment } from '@/components/ui/FlowBar'
import { Person } from '@/components/ui/Person'
import { Tile } from '@/components/ui/Tile'
import { groupedBars } from '@/charts/builders'
import { Chart } from '@/charts/Chart'
import { AREAS, type AreaKey } from '@/lib/areas'
import { addDays, addMonths, todayISO, weekStart } from '@/lib/dates'
import { budgetRows, counted, projections, sum as sumExp, within } from '@/lib/expenseStats'
import { formatDate, formatMoney, formatPercent } from '@/lib/format'
import { countedOther, countedPay, expectedMonthlyNet, missingPaycheques, otherWithin, payWithin, totals } from '@/lib/incomeStats'
import { compute, interestToCome, investedDeposits, isActive, live, otherLatest, otherValueCad } from '@/lib/investStats'
import { previousSpan, RANGES, spanFor, type RangeKey } from '@/lib/ranges'
import { accountRows, contributions } from '@/lib/savingsStats'
import { cn } from '@/lib/utils'

interface Todo { area: AreaKey; text: string; to: string; action: string }

const pct = (cur: number, prev: number) => (prev > 0 ? `${cur >= prev ? '+' : '−'}${Math.abs((cur / prev - 1) * 100).toFixed(1)}% vs previous period` : 'No previous period to compare')

export default function SummaryPage() {
  const exp = useExpenseData()
  const income = useIncomeData()
  const sv = useSavingsData()
  const inv = useInvestData()
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const range = (params.get('range') as RangeKey) || '3m'
  const whoP = params.get('who')
  const who = whoP === 'me' || whoP === 'wife' ? whoP : null
  const span = spanFor(range, today)
  const prev = previousSpan(span, range)
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase()
  const setParam = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })

  /* ---------- Numbers for the range ---------- */
  const earner = who ?? 'all'
  const incomeFor = (s: typeof span) => { const t = totals(payWithin(countedPay(income, earner), s), otherWithin(countedOther(income, earner), s)); return t.net + t.other }
  const spendFor = (s: typeof span) => sumExp(within(counted(exp, who ?? 'all'), s))
  const mySv = { ...sv, accounts: sv.accounts.filter((a) => !who || a.owner === who || a.owner === 'joint'), moves: sv.moves }
  const savedFor = (s: typeof span) => contributions({ ...mySv, moves: live(sv.moves).filter((m) => !who || sv.accounts.find((a) => a.id === m.accountId)?.owner === who) }, s)
  const investedFor = (s: typeof span) => investedDeposits(sv.moves, sv.accounts, s, who)
  const inc = incomeFor(span), spent = spendFor(span), saved = savedFor(span), invested = investedFor(span)
  const unaccounted = inc - spent - saved - invested
  const rate = inc > 0 ? saved / inc : null

  const split: Segment[] = [
    { label: 'Expenses', value: Math.max(spent, 0), color: 'var(--expense)' },
    { label: 'Saved', value: Math.max(saved, 0), color: 'var(--savings)' },
    { label: 'Invested', value: Math.max(invested, 0), color: 'var(--invest)' },
    { label: 'Unaccounted for', value: Math.max(unaccounted, 0), color: 'var(--neutral)' },
  ].filter((s) => s.value > 0)

  // Where our money is
  const rows = accountRows(sv, today).filter((r) => !who || r.acc.owner === who || r.acc.owner === 'joint')
  const cash = rows.filter((r) => r.acc.type === 'Checking').reduce((a, r) => a + r.cashCad, 0)
  const savingsTotal = rows.filter((r) => r.acc.type !== 'Checking').reduce((a, r) => a + r.cashCad, 0)
  const investedNow = rows.reduce((a, r) => a + r.investedCad, 0)
  const { holdings } = compute(inv, sv.accounts, today)
  const hs = holdings.filter((h) => !who || h.owner === who)
  const fx = inv.fixed.filter((f) => !f.deleted && isActive(f, today) && (!who || f.owner === who))
  const ot = inv.other.filter((o) => !o.deleted && (!who || o.owner === who))
  const invValue = hs.reduce((a, h) => a + h.valueCad, 0) + fx.reduce((a, f) => a + f.amount * inv.latestRates[f.currency], 0) + ot.reduce((a, o) => a + otherValueCad(inv, o), 0)
  const invCost = hs.reduce((a, h) => a + h.costCad, 0) + fx.reduce((a, f) => a + f.amount * f.rateToCad, 0) + ot.reduce((a, o) => a + o.putIn * (otherLatest(o)?.rate ?? 1), 0)
  const invGain = invValue - invCost
  const worth: Segment[] = [
    { label: 'Cash', value: cash, color: 'var(--cash)' },
    { label: 'Savings', value: savingsTotal, color: 'var(--savings)' },
    { label: 'Invested', value: investedNow + ot.reduce((a, o) => a + otherValueCad(inv, o), 0), color: 'var(--invest)' },
  ].filter((s) => s.value > 0)
  const worthTotal = worth.reduce((a, s) => a + s.value, 0)

  // Income against expenses, by month
  const months = Array.from({ length: 6 }, (_, i) => addMonths(today.slice(0, 8) + '01', -(5 - i)))
  const monthSpan = (m: string) => ({ start: m, end: addDays(addMonths(m, 1), -1) > today ? today : addDays(addMonths(m, 1), -1) })
  const labels = months.map((m) => new Intl.DateTimeFormat('en-CA', { month: 'short' }).format(new Date(`${m}T12:00:00`)))
  const incSeries = months.map((m) => Math.round(incomeFor(monthSpan(m))))
  const expSeries = months.map((m) => Math.round(spendFor(monthSpan(m))))

  /* ---------- Against the plan ---------- */
  const { rows: bRows } = budgetRows(exp, today, who ?? 'all')
  const onTrack = bRows.filter((r) => r.status === 'paid' || r.status === 'on-track').length
  const close = bRows.filter((r) => r.status === 'ahead' || r.status === 'due').length
  const over = bRows.filter((r) => r.status === 'over')
  const basicSubs = new Set(exp.settings.subcategories.filter((s) => s.basicLiving).map((s) => s.name))
  const basic = sumExp(within(counted(exp, who ?? 'all'), span).filter((e) => basicSubs.has(e.subcategory)))
  const proj = projections(exp, today, 3)
  const expectedNet = expectedMonthlyNet(income, earner)
  const maturities = fx.filter((f) => f.maturity >= today).sort((a, b) => a.maturity.localeCompare(b.maturity)).slice(0, 3)
  const pendingPayouts = inv.fixed.filter((f) => !f.deleted).flatMap((f) => f.payouts.filter((p) => p.status === 'pending').map((p) => ({ f, p })))

  /* ---------- This weekend ---------- */
  const todos: Todo[] = []
  const pendingPay = income.paycheques.filter((p) => !p.deleted && p.status === 'pending' && (!who || p.who === who))
  if (pendingPay.length) todos.push({ area: 'income', text: `Confirm ${pendingPay.length} paycheque${pendingPay.length === 1 ? '' : 's'}`, to: '/income?tab=log', action: 'Confirm paycheques' })
  const missing = missingPaycheques(income, today, earner).filter((m) => m.date >= addDays(today, -60))
  if (missing.length) todos.push({ area: 'income', text: `Log ${missing.length} missing paycheque${missing.length === 1 ? '' : 's'}, the latest from ${formatDate(missing[0].date)}`, to: '/income?tab=log', action: 'Add paycheque' })
  const pendingExp = exp.expenses.filter((e) => !e.deleted && e.status === 'pending' && (!who || e.who === who))
  if (pendingExp.length) todos.push({ area: 'expenses', text: `Confirm ${pendingExp.length} fixed expense${pendingExp.length === 1 ? '' : 's'}: ${pendingExp.slice(0, 2).map((e) => e.merchant).join(', ')}${pendingExp.length > 2 ? '…' : ''}`, to: '/expenses?tab=log', action: 'Review fixed expenses' })
  const lateplans = exp.planned.filter((p) => p.status === 'planned' && p.targetDate < today)
  if (lateplans.length) todos.push({ area: 'expenses', text: `${lateplans[0].name} was planned for ${formatDate(lateplans[0].targetDate)}. Did it happen?`, to: '/expenses?tab=log', action: 'Open planned' })
  if (pendingPayouts.length) todos.push({ area: 'investments', text: `Confirm ${pendingPayouts.length} fixed-term payout${pendingPayouts.length === 1 ? '' : 's'}`, to: '/investments?tab=log', action: 'Confirm payouts' })
  const staleAcc = accountRows(sv, today).filter((r) => (!who || r.acc.owner === who || r.acc.owner === 'joint') && r.staleDays !== null && r.staleDays > 21)
  if (staleAcc.length) todos.push({ area: 'savings', text: `Update the balance of ${staleAcc.slice(0, 2).map((r) => r.acc.name).join(', ')}${staleAcc.length > 2 ? ` and ${staleAcc.length - 2} more` : ''}`, to: '/savings?tab=log', action: 'Update balances' })
  const stalePx = hs.filter((h) => h.priceStale !== null && h.priceStale > 21)
  if (stalePx.length) todos.push({ area: 'investments', text: `Update ${stalePx.length} share price${stalePx.length === 1 ? '' : 's'} that ${stalePx.length === 1 ? 'is' : 'are'} weeks old`, to: '/investments?tab=log', action: 'Update prices' })

  // Weeks logged (any expense entry in the week)
  const thisWeek = weekStart(today)
  const weeks = Array.from({ length: 26 }, (_, i) => {
    const start = addDays(thisWeek, -7 * (25 - i))
    const n = exp.expenses.filter((e) => !e.deleted && e.date >= start && e.date <= addDays(start, 6) && e.status === 'confirmed').length
    return { start, n, state: i === 25 ? 'now' : n === 0 ? 'miss' : n < 3 ? 'part' : 'ok' } as const
  })
  const lastWeek = weeks[24]
  if (lastWeek.n === 0) todos.push({ area: 'expenses', text: 'Nothing was logged last week', to: '/expenses?tab=log', action: 'Log expenses' })
  const logged = weeks.slice(0, 25).filter((w) => w.state !== 'miss').length
  let streak = 0
  for (let i = 24; i >= 0 && weeks[i].state !== 'miss'; i--) streak++

  return (
    <PageFrame
      area="summary"
      noTabs
      sentence="Where we stand this weekend, pulled together from every other page."
      tiles={
        <>
          <Tile to="/income?tab=analyze" icon={Wallet} hue={AREAS.income.hue} label="Income" value={formatMoney(inc, { decimals: 0 })} note={pct(inc, incomeFor(prev))} />
          <Tile to="/expenses?tab=analyze" icon={Receipt} hue={AREAS.expenses.hue} label="Expenses" value={formatMoney(spent, { decimals: 0 })} note={pct(spent, spendFor(prev))} />
          <Tile to="/savings?tab=analyze" icon={PiggyBank} hue={AREAS.savings.hue} label="Saved" value={formatMoney(saved, { decimals: 0 })} note={rate !== null ? `${formatPercent(rate)} of take-home` : 'No income in range'} />
          <Tile to="/investments?tab=analyze" icon={TrendingUp} hue={AREAS.investments.hue} label="Invested" value={formatMoney(invested, { decimals: 0 })} note={pct(invested, investedFor(prev))} />
        </>
      }
      says={<>In {rangeLabel} we took home <b>{formatMoney(inc, { decimals: 0 })}</b>, spent <b>{formatMoney(spent, { decimals: 0 })}</b>, saved <b>{formatMoney(saved, { decimals: 0 })}</b> and invested <b>{formatMoney(invested, { decimals: 0 })}</b>. {todos.length ? `${todos.length} thing${todos.length === 1 ? '' : 's'} to do this weekend.` : 'Nothing left to do this weekend.'}</>}
    >
      {() => (
        <>
          <section aria-labelledby="wk" className="mb-6 rounded-md border border-line bg-panel px-5 py-4">
            <h2 id="wk" className="flex items-center gap-2.5 text-[17px] font-semibold">This weekend<span className="text-[13px] font-medium text-ink-2">{todos.length ? `${todos.length} left` : 'All done'}</span></h2>
            <p className="mb-2 text-[13px] text-ink-2">Each tag is the page where it gets done. Items clear themselves when the entry exists.</p>
            {todos.length === 0 ? <p className="flex items-center gap-2 py-2"><Check size={16} className="text-good" aria-hidden /> Everything is up to date.</p> : (
              <ul>
                {todos.map((t) => {
                  const A = AREAS[t.area]
                  return (
                    <li key={t.text} className="flex flex-wrap items-center gap-3 border-t border-line py-2 first:border-t-0">
                      <span style={{ '--h': A.hue } as React.CSSProperties} className="inline-flex items-center gap-1.5 rounded-sm border border-[color-mix(in_srgb,var(--h)_var(--tint-line),transparent)] bg-[color-mix(in_srgb,var(--h)_var(--tint),var(--bg))] px-2 py-0.5 text-[12.5px] font-medium"><A.icon size={13} className="text-[var(--h)]" aria-hidden />{A.label}</span>
                      <span className="min-w-0 flex-1">{t.text}</span>
                      <Link to={t.to} className="text-[13.5px] font-medium text-ink underline underline-offset-2 hover:text-role">{t.action}</Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
              {RANGES.map((r) => <Chip key={r.key} pressed={r.key === range} onClick={() => setParam('range', r.key)}>{r.label}</Chip>)}
            </div>
            <div role="group" aria-label="Whose" className="ml-auto flex gap-2">
              <Chip pressed={!who} onClick={() => setParam('who', '')}>Both</Chip>
              {(['me', 'wife'] as const).map((id) => <Chip key={id} pressed={who === id} onClick={() => setParam('who', id)}><Person id={id} /></Chip>)}
            </div>
          </div>

          <Block title="Where we stand" id="stand">
            <h3 className="mb-2 text-[15px] font-semibold">Where take-home went</h3>
            {split.length === 0 ? <p className="text-ink-2">No income or spending in this range.</p> : <FlowBar segments={split} label={`Take-home ${formatMoney(inc, { decimals: 0 })} went to ${split.map((s) => `${s.label} ${formatMoney(s.value, { decimals: 0 })}`).join(', ')}`} />}
            {unaccounted < 0 && <p className="mt-2 text-[13.5px] font-medium text-warn">We spent, saved and invested {formatMoney(-unaccounted, { decimals: 0 })} more than we took home in this range.</p>}
            <p className="mt-3 text-[15px]">Savings rate: <b>{rate !== null ? formatPercent(rate) : '—'}</b>. <Link to="/savings?tab=analyze" className="text-ink-2 underline underline-offset-2">See Savings</Link></p>

            <h3 className="mb-1 mt-6 text-[15px] font-semibold">Income against expenses</h3>
            <Chart height={220} label="Take-home and expenses by month, last 6 months"
              build={(t) => groupedBars(t, labels, ['Take-home', incSeries], ['Expenses', expSeries])}
              table={{ head: ['Month', 'Take-home', 'Expenses'], rows: labels.map((l, i) => [l, formatMoney(incSeries[i]), formatMoney(expSeries[i])]) }} />

            <div className="mt-6 grid grid-cols-2 gap-10 max-[980px]:grid-cols-1">
              <div>
                <h3 className="mb-2 text-[15px] font-semibold">Where our money is</h3>
                <FlowBar segments={worth} label={`Total ${formatMoney(worthTotal, { decimals: 0 })}`} />
                <p className="mt-2 text-[15px]">Total <b>{formatMoney(worthTotal, { decimals: 0 })}</b>. <Link to="/savings?tab=analyze" className="text-ink-2 underline underline-offset-2">See Savings</Link></p>
              </div>
              <div>
                <h3 className="mb-2 text-[15px] font-semibold">Investments</h3>
                <p className="text-[15px]"><Link to="/investments?tab=analyze" className="underline underline-offset-2"><b>{formatMoney(invValue, { decimals: 0 })}</b></Link> worth, {invGain >= 0 ? 'up' : 'down'} <b>{formatMoney(Math.abs(invGain), { decimals: 0 })}</b>{invCost > 0 && <>, a return of <b>{invGain >= 0 ? '+' : '−'}{Math.abs((invGain / invCost) * 100).toFixed(1)}%</b> since we started</>}.</p>
              </div>
            </div>
          </Block>

          <Block title="Against the plan" id="plan">
            <div className="grid grid-cols-2 gap-10 max-[980px]:grid-cols-1">
              <div>
                <h3 className="mb-1 text-[15px] font-semibold">Budget this month</h3>
                <p className="text-[15px]"><b>{onTrack}</b> on track or paid, <b>{close}</b> close or due, <b className={cn(over.length && 'text-bad')}>{over.length}</b> over.
                  {over.length > 0 && <> Over: {over.slice(0, 3).map((r) => r.name).join(', ')}{over.length > 3 ? '…' : ''}.</>} <Link to="/income?tab=analyze" className="text-ink-2 underline underline-offset-2">See budget</Link></p>
                <h3 className="mb-1 mt-4 text-[15px] font-semibold">Basic living cost</h3>
                <p className="text-[15px]"><b>{formatMoney(basic, { decimals: 0 })}</b> in {rangeLabel}{inc > 0 && <>, <b>{formatPercent(basic / inc)}</b> of take-home</>}.</p>
              </div>
              <div>
                <h3 className="mb-1 text-[15px] font-semibold">Next months</h3>
                <table className="w-full border-collapse text-[13.5px] tabular-nums">
                  <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-1.5 font-medium">Month</th><th className="py-1.5 text-right font-medium">Fixed</th><th className="py-1.5 text-right font-medium">Planned</th><th className="py-1.5 text-right font-medium">Expected pay</th></tr></thead>
                  <tbody>{proj.months.map((m, i) => (
                    <tr key={m} className="border-t border-line"><td className="py-1.5">{new Intl.DateTimeFormat('en-CA', { month: 'long' }).format(new Date(`${m}-15T12:00:00`))}</td>
                      <td className="py-1.5 text-right">{formatMoney(proj.fixed[i], { decimals: 0 })}</td><td className="py-1.5 text-right">{formatMoney(proj.planned[i], { decimals: 0 })}</td><td className="py-1.5 text-right">{formatMoney(expectedNet, { decimals: 0 })}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
            <h3 className="mb-1 mt-6 text-[15px] font-semibold">Upcoming maturities and payouts</h3>
            {maturities.length === 0 && pendingPayouts.length === 0 ? <p className="text-ink-2">Nothing coming up.</p> : (
              <>
                {maturities.map((f) => <p key={f.id} className="flex flex-wrap justify-between gap-2 border-t border-line py-1.5 tabular-nums first:border-t-0"><span><b className="font-medium">{f.name}</b> matures {formatDate(f.maturity)}</span><span>{formatMoney(f.amount, { currency: f.currency })} + {formatMoney(interestToCome(f), { currency: f.currency })} interest to come</span></p>)}
                {pendingPayouts.length > 0 && <p className="border-t border-line py-1.5">{pendingPayouts.length} payout{pendingPayouts.length === 1 ? ' is' : 's are'} waiting to be confirmed. <Link to="/investments?tab=log" className="text-ink-2 underline underline-offset-2">Confirm</Link></p>}
              </>
            )}
          </Block>

          <Block title="Weeks logged" id="weeks" aside={<span className="text-[13px] text-ink-3">Last 26 weeks</span>}>
            <div role="img" aria-label={`${logged} of 25 weeks logged, ${streak} in a row`} className="flex gap-1">
              {weeks.map((w) => (
                <span key={w.start} title={`Week of ${formatDate(w.start)}: ${{ ok: 'everything logged', part: 'partly logged', miss: 'nothing logged', now: 'this week, in progress' }[w.state]}`}
                  className={cn('h-7 flex-1 rounded-[4px]', w.state === 'miss' ? 'border border-line-strong bg-transparent' : w.state === 'now' ? 'border border-dashed border-line-strong' : w.state === 'part' ? 'bg-[color-mix(in_srgb,var(--role)_40%,var(--bg))]' : 'bg-ink-2')} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-8 text-[13.5px] text-ink-2">
              <span><b className="text-[22px] font-semibold text-ink">{streak}</b> weeks in a row</span>
              <span><b className="text-[22px] font-semibold text-ink">{logged} / 25</b> weeks logged</span>
            </div>
          </Block>
        </>
      )}
    </PageFrame>
  )
}
