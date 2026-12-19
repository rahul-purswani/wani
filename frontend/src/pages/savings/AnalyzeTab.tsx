import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useExpenseData } from '@/api/expenses'
import { useIncomeData } from '@/api/income'
import type { SavingsData } from '@/api/savingsTypes'
import { BarRow } from '@/components/ui/BarRow'
import { Block } from '@/components/ui/Block'
import { Chip } from '@/components/ui/Chip'
import { FlowBar, type Segment } from '@/components/ui/FlowBar'
import { Person } from '@/components/ui/Person'
import { hBars, lineEnd } from '@/charts/builders'
import { Chart } from '@/charts/Chart'
import { todayISO } from '@/lib/dates'
import { counted, sum as sumExpenses, within } from '@/lib/expenseStats'
import { formatDate, formatMoney, formatPercent } from '@/lib/format'
import { countedOther, countedPay, otherWithin, payWithin, totals } from '@/lib/incomeStats'
import { RANGES, spanDays, spanFor, type RangeKey } from '@/lib/ranges'
import { accountRows, contributions, groupOf, interestByAccount, live, totalOverTime } from '@/lib/savingsStats'
import { cn } from '@/lib/utils'
import { OWNER_TO_PERSON } from './Forms'

export function AnalyzeTab({ data }: { data: SavingsData }) {
  const [params, setParams] = useSearchParams()
  const exp = useExpenseData()
  const income = useIncomeData()
  const today = todayISO()
  const range = (params.get('range') as RangeKey) || '6m'
  const owner = params.get('who')
  const acct = params.get('acct') ?? ''
  const span = spanFor(range, today)
  const months = spanDays(span) / 30.4375
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase()
  const setParam = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })

  const all = useMemo(() => accountRows(data, today), [data, today])
  const rows = all.filter((r) => (!owner || OWNER_TO_PERSON[r.acc.owner] === owner) && (!acct || r.acc.id === acct))
  const ids = new Set(rows.map((r) => r.acc.id))
  const filteredData: SavingsData = { ...data, moves: live(data.moves).filter((m) => ids.has(m.accountId) || (m.toAccountId && ids.has(m.toAccountId))) }

  // Where our money is
  const sumBy = (f: (r: (typeof rows)[number]) => number, g?: string) => rows.filter((r) => !g || groupOf(r.acc) === g).reduce((a, r) => a + f(r), 0)
  const cash = sumBy((r) => r.cashCad, 'Cash')
  const savings = sumBy((r) => r.cashCad, 'Savings')
  const registeredCash = sumBy((r) => r.cashCad, 'Registered')
  const other = sumBy((r) => r.cashCad, 'Other')
  const invested = sumBy((r) => r.investedCad)
  const total = cash + savings + registeredCash + other + invested
  // Registered accounts: cash part counts as savings, investments count as invested
  const savingsShare = total ? (savings + registeredCash + other) / total : 0

  const segs: Segment[] = [
    { label: 'Cash', value: cash, color: 'var(--cash)' },
    { label: 'Savings', value: savings + other, color: 'var(--role)' },
    { label: 'Registered, cash part', value: registeredCash, color: 'color-mix(in srgb, var(--role) 55%, var(--bg))' },
    { label: 'Invested', value: invested, color: 'var(--invest)' },
  ]
  const byPerson = (['me', 'wife', 'shared'] as const).map((id) => ({ id, v: rows.filter((r) => OWNER_TO_PERSON[r.acc.owner] === id).reduce((a, r) => a + r.totalCad, 0) }))
  const byCurrency = (['CAD', 'USD', 'INR'] as const).map((c) => ({
    c, rowsC: rows.filter((r) => r.acc.currency === c),
  })).filter((x) => x.rowsC.length).map((x) => ({
    c: x.c, original: x.rowsC.reduce((a, r) => a + r.balance, 0), cad: x.rowsC.reduce((a, r) => a + r.cashCad, 0),
  }))

  // How it grows
  const growth = useMemo(() => totalOverTime({ ...data, accounts: rows.map((r) => r.acc) }, today, 12), [data, rows, today])
  const added = contributions(filteredData, span)
  const interest = interestByAccount(filteredData, span)
  const interestTotal = interest.reduce((a, [, v]) => a + v, 0)

  // Savings rate
  const earner = owner === 'me' || owner === 'wife' ? owner : 'all'
  const inc = totals(payWithin(countedPay(income, earner), span), otherWithin(countedOther(income, earner), span))
  const netIncome = inc.net + inc.other
  const rate = netIncome > 0 ? added / netIncome : null
  const planned = data.settings.monthlySavingsTarget * months

  // Safety
  const spendPerMonth = sumExpenses(within(counted(exp), spanFor('3m', today))) / (spanDays(spanFor('3m', today)) / 30.4375)
  const liquid = all.filter((r) => ['Cash', 'Savings'].includes(groupOf(r.acc))).reduce((a, r) => a + r.cashCad, 0)
  const emergency = all.filter((r) => r.acc.emergency).reduce((a, r) => a + r.cashCad, 0)
  const goal = data.settings.emergencyGoalMonths
  const mo = (v: number) => (spendPerMonth > 0 ? v / spendPerMonth : 0)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
          {RANGES.map((r) => <Chip key={r.key} pressed={r.key === range} onClick={() => setParam('range', r.key)}>{r.label}</Chip>)}
        </div>
        <label className="ml-auto flex items-center gap-2 text-[13px] text-ink-2">Account
          <select value={acct} onChange={(e) => setParam('acct', e.target.value)} className="rounded-md border border-line-strong bg-bg px-2 py-1 text-[13px] text-ink">
            <option value="">All accounts</option>
            {data.accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-3 text-[15px] [font-variant-numeric:lining-nums_proportional-nums]">
        We have <b>{formatMoney(total, { decimals: 0 })}</b> across {rows.length} account{rows.length === 1 ? '' : 's'}, and put <b>{formatMoney(added, { decimals: 0 })}</b> into savings in {rangeLabel}.
      </p>

      <Block title="Where our money is" id="where">
        <FlowBar segments={segs} label={`Total ${formatMoney(total, { decimals: 0 })}: ${segs.map((s) => `${s.label} ${formatMoney(s.value, { decimals: 0 })}`).join(', ')}`} />
        <p className="mt-4 max-w-[80ch] text-[15px]">
          <b>{formatPercent(savingsShare)}</b> is cash and savings, <b>{formatPercent(total ? invested / total : 0)}</b> is invested.
          In TFSA, FHSA and RRSP accounts, the cash part counts as savings and the investments count as invested. The invested figures are placeholders until the Investments page exists.
        </p>

        <h3 className="mb-1 mt-6 text-[15px] font-semibold">By account</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-[13.5px]">
            <thead>
              <tr className="text-left text-[12.5px] font-medium text-ink-3">
                <th className="py-2 font-medium">Account</th><th className="py-2 text-right font-medium">Balance</th>
                <th className="py-2 text-right font-medium">Put in</th><th className="py-2 text-right font-medium">Today in CAD</th><th className="py-2 text-right font-medium">Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.acc.id} className="h-[var(--row)] border-t border-line">
                  <td className="py-1"><span className="font-medium">{r.acc.name}</span><span className="block text-[12px] text-ink-3">{r.acc.type}</span></td>
                  <td className="py-1 text-right tabular-nums">
                    {formatMoney(r.balance, { currency: r.acc.currency })}
                    {r.investedCad > 0 && <span className="block text-[12px] text-ink-3">+ {formatMoney(r.investedCad, { decimals: 0 })} invested</span>}
                  </td>
                  <td className="py-1 text-right tabular-nums">{r.acc.type === 'Checking' ? '—' : formatMoney(r.putInCad)}</td>
                  <td className="py-1 text-right tabular-nums">{formatMoney(r.cashCad)}</td>
                  <td className="py-1 text-right tabular-nums">
                    {r.acc.type === 'Checking' ? '—' : <span className="group relative inline-block cursor-help underline decoration-dotted underline-offset-2" tabIndex={0}>
                      {formatMoney(r.changeCad, { signed: true })}
                      <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-[60] mt-1 hidden min-w-[200px] rounded-md border border-line-strong bg-bg px-[11px] py-2 text-left text-[12.5px] no-underline shadow-[var(--shadow-pop)] group-hover:block group-focus:block">
                        <span className="flex justify-between gap-4"><span className="text-ink-2">Growth of the holding</span><b className="tabular-nums">{formatMoney(r.growthCad, { signed: true })}</b></span>
                        <span className="flex justify-between gap-4"><span className="text-ink-2">Exchange rate</span><b className="tabular-nums">{formatMoney(r.fxCad, { signed: true })}</b></span>
                      </span>
                    </span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-10 max-[980px]:grid-cols-1">
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">By person</h3>
            {byPerson.map((x) => <BarRow key={x.id} labelWidth={96} label={<Person id={x.id} />} value={x.v} max={Math.max(...byPerson.map((y) => y.v), 1)} />)}
          </div>
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">By currency</h3>
            {byCurrency.map((x) => (
              <p key={x.c} className="flex justify-between border-t border-line py-1.5 tabular-nums first:border-t-0">
                <span>{x.c}</span>
                <span>{formatMoney(x.original, { currency: x.c })}{x.c !== 'CAD' && <span className="ml-2 text-ink-3">{formatMoney(x.cad, { decimals: 0 })} today</span>}</span>
              </p>
            ))}
          </div>
        </div>
      </Block>

      <Block title="How it grows" id="grow">
        <h3 className="mb-1 text-[15px] font-semibold">Cash and savings over time</h3>
        <Chart
          height={220} label={`Total in cash and savings accounts, last 12 months, now ${formatMoney(growth.values.at(-1) ?? 0, { decimals: 0 })}`}
          build={(t) => lineEnd(t, growth.labels, growth.values.map((v) => (Number.isNaN(v) ? null : v)), (n) => `$${Math.round(n / 1000)}k`)}
          table={{ head: ['Month end', 'Total'], rows: growth.labels.map((l, i) => [l, Number.isNaN(growth.values[i]) ? '—' : formatMoney(growth.values[i])]) }}
        />
        <p className="mt-1 text-[12.5px] text-ink-3">Valued at today's exchange rates, cash part only.</p>
        <p className="mt-4 max-w-[80ch] text-[15px]">
          In {rangeLabel} we added <b>{formatMoney(added, { decimals: 0 })}</b> and earned <b>{formatMoney(interestTotal, { decimals: 0 })}</b> in interest.
        </p>
        <div className="mt-4 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-10 max-[980px]:grid-cols-1">
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">Interest earned by account</h3>
            {interest.length === 0 ? <p className="text-ink-2">No interest logged in this range.</p> : (
              <Chart
                height={Math.max(120, interest.length * 34)} label={`Interest by account: ${interest.map(([n, v]) => `${n} ${formatMoney(v, { decimals: 0 })}`).join(', ')}`}
                build={(t) => hBars(t, interest.map(([n, v]) => [n, Math.round(v)] as [string, number]))}
                table={{ head: ['Account', 'Interest'], rows: interest.map(([n, v]) => [n, formatMoney(v)]) }}
              />
            )}
          </div>
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">Rate each account pays</h3>
            {rows.filter((r) => r.acc.interestRate !== undefined).map((r) => (
              <p key={r.acc.id} className="flex justify-between border-t border-line py-1.5 tabular-nums first:border-t-0"><span>{r.acc.name}</span><span>{r.acc.interestRate}%</span></p>
            ))}
          </div>
        </div>
      </Block>

      <Block title="Savings rate" id="rate">
        {rate === null ? <p className="text-ink-2">No income logged in this range to compare with.</p> : (
          <p className="max-w-[80ch] text-[15px]">
            We saved <b>{formatMoney(added, { decimals: 0 })}</b> of <b>{formatMoney(netIncome, { decimals: 0 })}</b> take-home, a savings rate of <b>{formatPercent(rate)}</b>.
          </p>
        )}
        <div className="mt-3 max-w-[560px]">
          <BarRow labelWidth={96} label="Planned" value={planned} max={Math.max(planned, added, 1)} />
          <BarRow labelWidth={96} label="Saved" value={Math.max(added, 0)} max={Math.max(planned, added, 1)} note={planned ? `${formatPercent(Math.max(added, 0) / planned)} of plan` : undefined} />
        </div>
        <p className="mt-2 text-[12.5px] text-ink-3">Planned is {formatMoney(data.settings.monthlySavingsTarget, { decimals: 0 })} a month, set under Targets on the Log tab. It moves to the Income budget once that has savings targets.</p>
      </Block>

      <Block title="Safety" id="safety">
        <p className="max-w-[80ch] text-[15px]">
          Our emergency fund covers about <b>{mo(emergency).toFixed(1)} months</b> of spending (the accounts marked as emergency money). All cash and savings together would cover <b>{mo(liquid).toFixed(1)} months</b>.
          Spending averages {formatMoney(spendPerMonth, { decimals: 0 })} a month over the last 3 months.
        </p>
        <div className="mt-3 max-w-[560px]">
          {[['Emergency money', emergency], ['All cash and savings', liquid]].map(([label, v]) => (
            <div key={label as string} className="grid grid-cols-[140px_1fr_auto] items-center gap-3 py-1.5">
              <span>{label}</span>
              <div className="relative h-[14px] rounded-sm bg-panel-2" aria-hidden>
                <div className={cn('h-full rounded-[4px]', mo(v as number) >= goal ? 'bg-good' : 'bg-role')} style={{ width: `${Math.min(mo(v as number) / goal, 1) * 100}%` }} />
              </div>
              <span className="tabular-nums">{mo(v as number).toFixed(1)} of {goal} months</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-ink-3">Updated {formatDate(today)}. Mark accounts as emergency money when you edit them.</p>
      </Block>
    </div>
  )
}
