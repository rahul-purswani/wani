import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIncomeData } from '@/api/income'
import type { InvestData, RegisteredType } from '@/api/investTypes'
import { useSavingsData } from '@/api/savings'
import type { Account } from '@/api/savingsTypes'
import { Block } from '@/components/ui/Block'
import { Chip, Cat } from '@/components/ui/Chip'
import { FlowBar, type Segment } from '@/components/ui/FlowBar'
import { Person } from '@/components/ui/Person'
import { SidePanel } from '@/components/ui/SidePanel'
import { hBars, stackedBars, twoLines } from '@/charts/builders'
import { Chart } from '@/charts/Chart'
import { addMonths, todayISO } from '@/lib/dates'
import { formatDate, formatMoney, formatPercent } from '@/lib/format'
import { countedOther, countedPay, otherWithin, payWithin, totals } from '@/lib/incomeStats'
import { compute, interestReceived, interestToCome, isActive, live, otherLatest, otherValueCad, REGISTERED, valueOverTime, type Holding } from '@/lib/investStats'
import { inSpan, RANGES, spanFor, type RangeKey } from '@/lib/ranges'
import { cn } from '@/lib/utils'
import { investAccounts } from './Forms'

const k = (n: number) => `$${Math.round(n / 1000)}k`
const signed = (v: number | null) => (v === null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)}%`)

export function AnalyzeTab({ data, accounts }: { data: InvestData; accounts: Account[] }) {
  const [params, setParams] = useSearchParams()
  const income = useIncomeData()
  const savings = useSavingsData()
  const today = todayISO()
  const range = (params.get('range') as RangeKey) || '6m'
  const who = params.get('who')
  const acct = params.get('acct') ?? ''
  const span = spanFor(range, today)
  const rangeLabel = RANGES.find((r) => r.key === range)!.label.toLowerCase()
  const setParam = (key: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(key, v); else n.delete(key); return n }, { replace: true })
  const [sort, setSort] = useState<'value' | 'return'>('value')
  const [open, setOpen] = useState<string | null>(null)

  const { holdings: allHoldings, sales, running } = useMemo(() => compute(data, accounts, today), [data, accounts, today])
  const pass = (owner: string) => !who || owner === who
  const holdings = allHoldings.filter((h) => pass(h.owner) && (!acct || h.accountIds.includes(acct)))
  const fixed = data.fixed.filter((f) => !f.deleted && pass(f.owner) && (!acct || f.accountId === acct))
  const activeFixed = fixed.filter((f) => isActive(f, today))
  const others = who === 'shared' ? [] : data.other.filter((o) => !o.deleted && pass(o.owner) && !acct)

  const stockValue = holdings.reduce((a, h) => a + h.valueCad, 0)
  const fixedValue = activeFixed.reduce((a, f) => a + f.amount * data.latestRates[f.currency], 0)
  const otherValue = others.reduce((a, o) => a + otherValueCad(data, o), 0)
  const total = stockValue + fixedValue + otherValue
  const putIn = holdings.reduce((a, h) => a + h.costCad, 0) + activeFixed.reduce((a, f) => a + f.amount * f.rateToCad, 0) + others.reduce((a, o) => a + o.putIn * (otherLatest(o)?.rate ?? 1), 0)

  const accType = (id: string) => accounts.find((a) => a.id === id)?.type ?? 'Other'
  const byType = new Map<string, number>()
  for (const h of holdings) for (const id of h.accountIds) byType.set(accType(id), (byType.get(accType(id)) ?? 0) + h.valueCad / h.accountIds.length)
  for (const f of activeFixed) byType.set(accType(f.accountId), (byType.get(accType(f.accountId)) ?? 0) + f.amount * data.latestRates[f.currency])
  const kinds: Segment[] = [
    { label: 'Stocks', value: holdings.filter((h) => h.kind === 'Stock').reduce((a, h) => a + h.valueCad, 0), color: 'var(--role)' },
    { label: 'Funds and ETFs', value: holdings.filter((h) => h.kind !== 'Stock').reduce((a, h) => a + h.valueCad, 0), color: 'color-mix(in srgb, var(--role) 55%, var(--bg))' },
    { label: 'Fixed-term', value: fixedValue, color: 'var(--cash)' },
    { label: 'Other', value: otherValue, color: 'var(--neutral)' },
  ].filter((s) => s.value > 0)
  const byCur = (['CAD', 'USD', 'INR'] as const).map((c) => ({ c, v: holdings.filter((h) => h.currency === c).reduce((a, h) => a + h.valueCad, 0) + activeFixed.filter((f) => f.currency === c).reduce((a, f) => a + f.amount * data.latestRates[c], 0) + others.filter((o) => o.currency === c).reduce((a, o) => a + otherValueCad(data, o), 0) })).filter((x) => x.v > 0)

  const series = useMemo(() => valueOverTime(data, today, 12, who === 'me' || who === 'wife' ? who : null), [data, today, who])

  // Return per investment
  const divs = (ticker: string, owner: string) => live(data.trades).filter((t) => t.type === 'dividend' && t.ticker === ticker && t.owner === owner && inSpan(t.date, span)).reduce((a, t) => a + (t.amount - t.tax) * t.rate, 0)
  const returnRows = [
    ...holdings.map((h) => ({ key: h.key, name: h.ticker, sub: h.name, owner: h.owner, income: divs(h.ticker, h.owner), gain: h.gainCad, ret: h.returnPct, own: h.costOrig > 0 ? h.valueOrig / h.costOrig - 1 : null, value: h.valueCad, h })),
    ...fixed.map((f) => ({ key: f.id, name: f.name, sub: `Fixed-term, ${f.rate}%`, owner: f.owner, income: interestReceived(f, span) * f.rateToCad, gain: 0, ret: f.rate / 100, own: f.rate / 100, value: f.amount * data.latestRates[f.currency], h: undefined as Holding | undefined })),
  ].sort((a, b) => (sort === 'return' ? (b.ret ?? -9) - (a.ret ?? -9) : b.value - a.value))

  // Realized gains
  const taxedSales = sales.filter((s) => s.taxed && pass(s.owner))
  const years = [...new Set(taxedSales.map((s) => s.date.slice(0, 4)))].sort().reverse()

  // Income from investments by month, last 12 months
  const months = Array.from({ length: 12 }, (_, i) => addMonths(today.slice(0, 8) + '01', -(11 - i)))
  const monthKey = (d: string) => d.slice(0, 7)
  const inc = months.map((m) => {
    const ds = live(data.trades).filter((t) => t.type === 'dividend' && pass(t.owner) && monthKey(t.date) === monthKey(m))
    const fx = fixed.flatMap((f) => f.payouts.filter((p) => p.status === 'confirmed' && monthKey(p.date) === monthKey(m)).map((p) => (p.received ?? p.expected) * f.rateToCad))
    return { paid: Math.round(ds.filter((t) => !t.reinvested).reduce((a, t) => a + (t.amount - t.tax) * t.rate, 0) + fx.reduce((a, v) => a + v, 0)), re: Math.round(ds.filter((t) => t.reinvested).reduce((a, t) => a + (t.amount - t.tax) * t.rate, 0)) }
  })
  const monthLabels = months.map((m) => new Intl.DateTimeFormat('en-CA', { month: 'short' }).format(new Date(`${m}T12:00:00`)))

  // How much we invest, and contribution room
  const invAccIds = new Set(investAccounts(accounts).map((a) => a.id))
  const sv = savings
  const deposits = (from: string, to: string, ownerFilter?: string, types?: string[]) => live(sv.moves).filter((m) => m.date >= from && m.date <= to).reduce((a, m) => {
    const acc = (id?: string) => sv.accounts.find((x) => x.id === id)
    const into = m.type === 'deposit' ? acc(m.accountId) : m.type === 'transfer' ? acc(m.toAccountId) : undefined
    if (!into || !invAccIds.has(into.id)) return a
    if (m.type === 'transfer' && invAccIds.has(m.accountId)) return a
    if (ownerFilter && into.owner !== ownerFilter) return a
    if (types && !types.includes(into.type)) return a
    return a + m.amount * m.rate
  }, 0)
  const invested = deposits(span.start, span.end, who === 'me' || who === 'wife' ? who : undefined)
  const earner = who === 'me' || who === 'wife' ? who : 'all'
  const inc2 = totals(payWithin(countedPay(income, earner), span), otherWithin(countedOther(income, earner), span))
  const rate = inc2.net + inc2.other > 0 ? invested / (inc2.net + inc2.other) : null
  const types: RegisteredType[] = ['TFSA', 'RRSP', 'FHSA']
  const roomRows = (['me', 'wife'] as const).flatMap((o) => types.map((t) => ({ o, t, r: data.settings.room[o][t] }))).filter((x) => x.r && pass(x.o)).map(({ o, t, r }) => {
    const used = deposits(r!.asOf, today, o, [t])
    const thisYear = deposits(`${today.slice(0, 4)}-01-01`, today, o, [t])
    return { o, t, start: r!.start, asOf: r!.asOf, used, left: r!.start - used, thisYear, limit: data.settings.limits[t] }
  })

  const openHolding = open ? allHoldings.find((h) => h.key === open) : null
  const history = open ? live(data.trades).filter((t) => `${t.ticker}|${t.owner}` === open).sort((a, b) => b.date.localeCompare(a.date)) : []
  const upcoming = fixed.filter((f) => f.maturity >= today).sort((a, b) => a.maturity.localeCompare(b.maturity))

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Range" className="flex flex-wrap gap-2">
          {RANGES.map((r) => <Chip key={r.key} pressed={r.key === range} onClick={() => setParam('range', r.key)}>{r.label}</Chip>)}
        </div>
        <label className="ml-auto flex items-center gap-2 text-[13px] text-ink-2">Account
          <select value={acct} onChange={(e) => setParam('acct', e.target.value)} className="rounded-md border border-line-strong bg-bg px-2 py-1 text-[13px] text-ink">
            <option value="">All accounts</option>
            {investAccounts(accounts).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-3 text-[15px]">
        Our investments are worth <b>{formatMoney(total, { decimals: 0 })}</b>, from <b>{formatMoney(putIn, { decimals: 0 })}</b> put in. In {rangeLabel} we put in <b>{formatMoney(invested, { decimals: 0 })}</b>{rate !== null && <> ({formatPercent(rate)} of take-home)</>}.
      </p>

      <Block title="What we hold" id="hold">
        {holdings.length === 0 ? <p className="text-ink-2">No stock holdings for this filter.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-[13.5px]">
              <thead><tr className="text-left text-[12.5px] font-medium text-ink-3">
                <th className="py-2 font-medium">Holding</th><th className="py-2 text-right font-medium">Shares</th><th className="py-2 text-right font-medium">Avg cost</th>
                <th className="py-2 text-right font-medium">Price</th><th className="py-2 text-right font-medium">Value</th><th className="py-2 text-right font-medium">Put in</th>
                <th className="py-2 text-right font-medium">Today in CAD</th><th className="py-2 text-right font-medium">Change</th>
              </tr></thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.key} className="h-[var(--row)] border-t border-line hover:bg-hover">
                    <td className="py-1"><button onClick={() => setOpen(h.key)} className="cursor-pointer text-left font-medium underline-offset-2 hover:underline" aria-label={`History of ${h.ticker}`}>{h.ticker}</button> <Person id={h.owner} />
                      <span className="block text-[12px] text-ink-3">{h.name}</span></td>
                    <td className="py-1 text-right tabular-nums">{h.qty % 1 ? h.qty.toFixed(2) : h.qty}</td>
                    <td className="py-1 text-right tabular-nums">{formatMoney(h.avgCostOrig, { currency: h.currency })}</td>
                    <td className="py-1 text-right tabular-nums">{formatMoney(h.price, { currency: h.currency })}{h.priceStale !== null && h.priceStale > 21 && <span className="block text-[12px] text-warn">{Math.floor(h.priceStale / 7)} weeks old</span>}</td>
                    <td className="py-1 text-right tabular-nums">{formatMoney(h.valueOrig, { currency: h.currency })}</td>
                    <td className="py-1 text-right tabular-nums">{formatMoney(h.costCad)}</td>
                    <td className="py-1 text-right tabular-nums">{formatMoney(h.valueCad)}</td>
                    <td className="py-1 text-right tabular-nums">
                      <span tabIndex={0} className="group relative inline-block cursor-help underline decoration-dotted underline-offset-2">
                        {formatMoney(h.gainCad, { signed: true })} <span className="text-ink-3">{signed(h.returnPct)}</span>
                        <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-[60] mt-1 hidden min-w-[220px] rounded-md border border-line-strong bg-bg px-[11px] py-2 text-left text-[12.5px] no-underline shadow-[var(--shadow-pop)] group-hover:block group-focus:block">
                          <span className="flex justify-between gap-4"><span className="text-ink-2">The investment</span><b>{formatMoney(h.investGainCad, { signed: true })}</b></span>
                          <span className="flex justify-between gap-4"><span className="text-ink-2">Exchange rate</span><b>{formatMoney(h.fxGainCad, { signed: true })}</b></span>
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <h3 className="mb-2 mt-6 text-[15px] font-semibold">Split by kind</h3>
        <FlowBar segments={kinds} label={`By kind: ${kinds.map((s) => `${s.label} ${formatMoney(s.value, { decimals: 0 })}`).join(', ')}`} />
        <div className="mt-6 grid grid-cols-2 gap-10 max-[980px]:grid-cols-1">
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">By account type</h3>
            {[...byType].sort((a, b) => b[1] - a[1]).map(([t, v]) => <p key={t} className="flex justify-between border-t border-line py-1.5 tabular-nums first:border-t-0"><span>{t === 'Other' ? 'Non-registered' : t}{REGISTERED.includes(t) && <span className="ml-2 text-[12px] text-ink-3">registered</span>}</span><span>{formatMoney(v, { decimals: 0 })}</span></p>)}
          </div>
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">By currency</h3>
            {byCur.map((x) => <p key={x.c} className="flex justify-between border-t border-line py-1.5 tabular-nums first:border-t-0"><span>{x.c}</span><span>{formatMoney(x.v, { decimals: 0 })} today</span></p>)}
          </div>
        </div>
      </Block>

      <Block title="How it is doing" id="doing">
        <h3 className="mb-1 text-[15px] font-semibold">Worth against put in, stocks and ETFs</h3>
        <Chart height={240} label={`Stock holdings now worth ${formatMoney(series.worth.at(-1) ?? 0, { decimals: 0 })}, ${formatMoney(series.putIn.at(-1) ?? 0, { decimals: 0 })} put in`}
          build={(t) => twoLines(t, series.labels, series.worth, series.putIn, k)}
          table={{ head: ['Month end', 'Worth', 'Put in'], rows: series.labels.map((l, i) => [l, formatMoney(series.worth[i]), formatMoney(series.putIn[i])]) }} />
        <p className="mt-1 text-[12.5px] text-ink-3">Uses the prices and exchange rates entered each week, so the early months show only the weeks we recorded.</p>
        <h3 className="mb-2 mt-6 text-[15px] font-semibold">Return per investment, {rangeLabel}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-[13.5px]">
            <thead><tr className="text-left text-[12.5px] font-medium text-ink-3">
              <th className="py-2 font-medium">Investment</th><th className="py-2 text-right font-medium">Dividends and interest</th><th className="py-2 text-right font-medium">Gain or loss</th>
              <th className="py-2 text-right font-medium">Return, own currency</th>
              <th className="py-2 text-right font-medium"><button onClick={() => setSort(sort === 'return' ? 'value' : 'return')} className="cursor-pointer font-medium underline-offset-2 hover:underline" aria-label="Sort by return">Return in CAD {sort === 'return' ? '↓' : ''}</button></th>
            </tr></thead>
            <tbody>
              {returnRows.map((r) => (
                <tr key={r.key} className="h-[var(--row)] border-t border-line">
                  <td className="py-1"><span className="font-medium">{r.name}</span> <Person id={r.owner} /><span className="block text-[12px] text-ink-3">{r.sub}</span></td>
                  <td className="py-1 text-right tabular-nums">{formatMoney(r.income)}</td>
                  <td className="py-1 text-right tabular-nums">{r.h ? formatMoney(r.gain, { signed: true }) : '—'}</td>
                  <td className="py-1 text-right tabular-nums">{signed(r.own)}</td>
                  <td className="py-1 text-right tabular-nums">{signed(r.ret)}{!r.h && <span className="block text-[12px] text-ink-3">yearly rate</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-[12.5px] text-ink-3">The return is since we bought, not per year. The own-currency and CAD columns differ by the exchange-rate effect.</p>
        {returnRows.some((r) => r.h) && (
          <>
            <h3 className="mb-1 mt-6 text-[15px] font-semibold">Gain or loss by holding</h3>
            <Chart height={Math.max(120, holdings.length * 34)} label={`Gain by holding: ${holdings.map((h) => `${h.ticker} ${formatMoney(h.gainCad, { decimals: 0 })}`).join(', ')}`}
              build={(t) => hBars(t, holdings.map((h) => [`${h.ticker}`, Math.round(h.gainCad)] as [string, number]).sort((a, b) => b[1] - a[1]))}
              table={{ head: ['Holding', 'Gain in CAD'], rows: holdings.map((h) => [h.ticker, formatMoney(h.gainCad)]) }} />
          </>
        )}
        <h3 className="mb-2 mt-6 text-[15px] font-semibold">Realized gains and losses</h3>
        {years.length === 0 ? <p className="text-ink-2">No sales in accounts that are taxed.</p> : (
          <table className="w-full max-w-[640px] border-collapse text-[13.5px]">
            <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-2 font-medium">Year</th><th className="py-2 text-right font-medium">Counted</th><th className="py-2 text-right font-medium">Superficial losses, not counted</th></tr></thead>
            <tbody>{years.map((y) => {
              const ys = taxedSales.filter((s) => s.date.startsWith(y))
              return <tr key={y} className="h-[var(--row)] border-t border-line"><td className="py-1">{y}</td>
                <td className="py-1 text-right tabular-nums">{formatMoney(ys.filter((s) => !s.superficial).reduce((a, s) => a + s.gainCad, 0), { signed: true })}</td>
                <td className="py-1 text-right tabular-nums">{formatMoney(ys.filter((s) => s.superficial).reduce((a, s) => a + s.gainCad, 0), { signed: true })}</td></tr>
            })}</tbody>
          </table>
        )}
        {taxedSales.map((s) => <p key={s.tradeId} className="mt-1 text-[12.5px] text-ink-2">{formatDate(s.date)}, {s.ticker}: {formatMoney(s.gainCad, { signed: true })}{s.superficial && <span className="ml-2 font-medium text-warn">Superficial loss. Not counted, and it should be added to the cost of the shares bought back.</span>}</p>)}
      </Block>

      <Block title="Income from investments" id="income">
        <Chart height={220} label="Dividends and interest by month, last 12 months"
          build={(t) => stackedBars(t, monthLabels, ['Paid out', inc.map((x) => x.paid)], ['Reinvested', inc.map((x) => x.re)])}
          table={{ head: ['Month', 'Paid out', 'Reinvested'], rows: monthLabels.map((l, i) => [l, formatMoney(inc[i].paid), formatMoney(inc[i].re)]) }} />
        <h3 className="mb-1 mt-6 text-[15px] font-semibold">Upcoming maturities</h3>
        {upcoming.length === 0 ? <p className="text-ink-2">No fixed-term investments are due to mature.</p> : upcoming.map((f) => (
          <p key={f.id} className="flex flex-wrap justify-between gap-2 border-t border-line py-1.5 tabular-nums first:border-t-0">
            <span><b className="font-medium">{f.name}</b> <span className="text-ink-3">{formatDate(f.maturity)}, {Math.round((Date.parse(f.maturity) - Date.parse(today)) / 864e5)} days</span></span>
            <span>{formatMoney(f.amount, { currency: f.currency })} <span className="text-ink-3">+ {formatMoney(interestToCome(f), { currency: f.currency })} interest to come</span></span>
          </p>
        ))}
      </Block>

      <Block title="How much we invest" id="invest">
        <p className="max-w-[80ch] text-[15px]">
          Into investment accounts in {rangeLabel}: <b>{formatMoney(invested, { decimals: 0 })}</b>{rate !== null ? <>, <b>{formatPercent(rate)}</b> of take-home.</> : '.'}
        </p>
        <h3 className="mb-1 mt-4 text-[15px] font-semibold">Contribution room</h3>
        {roomRows.length === 0 ? <p className="text-ink-2">Enter starting room on the Log tab to track it.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] border-collapse text-[13.5px]">
            <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-2 font-medium">Account</th><th className="py-2 text-right font-medium">Starting room</th><th className="py-2 text-right font-medium">Used since</th><th className="py-2 text-right font-medium">Room left</th><th className="py-2 text-right font-medium">This year, of limit</th></tr></thead>
            <tbody>{roomRows.map((r) => (
              <tr key={`${r.o}${r.t}`} className="h-[var(--row)] border-t border-line">
                <td className="py-1"><Person id={r.o} /> <span className="font-medium">{r.t}</span></td>
                <td className="py-1 text-right tabular-nums">{formatMoney(r.start, { decimals: 0 })}<span className="block text-[12px] text-ink-3">as of {formatDate(r.asOf)}</span></td>
                <td className="py-1 text-right tabular-nums">{formatMoney(r.used, { decimals: 0 })}</td>
                <td className={cn('py-1 text-right tabular-nums', r.left < 0 && 'font-medium text-bad')}>{r.left < 0 ? '−' : ''}{formatMoney(Math.abs(r.left), { decimals: 0 })}{r.left < 0 && <span className="block text-[12px]">Over the room</span>}</td>
                <td className="py-1 text-right tabular-nums">{formatMoney(r.thisYear, { decimals: 0 })} of {formatMoney(r.limit, { decimals: 0 })}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </Block>

      <SidePanel open={!!open} onClose={() => setOpen(null)} title={openHolding ? `${openHolding.ticker}, ${openHolding.name}` : 'History'}>
        {openHolding && <p className="mb-3 text-[13.5px] text-ink-2">Holding {openHolding.qty} shares at an average cost of {formatMoney(openHolding.avgCostOrig, { currency: openHolding.currency })}.</p>}
        {history.length === 0 ? <p className="text-ink-2">No entries.</p> : history.map((t) => {
          const r = running.get(t.id)
          return (
            <div key={t.id} className="border-t border-line py-2 text-[13.5px]">
              <div className="flex justify-between gap-3"><span><Cat>{t.type === 'buy' ? 'Bought' : t.type === 'sell' ? 'Sold' : 'Dividend'}</Cat> <span className="text-ink-2">{formatDate(t.date)}</span></span>
                <span className="tabular-nums">{formatMoney(t.type === 'dividend' ? t.amount : t.qty * t.price, { currency: t.currency })}</span></div>
              <p className="mt-0.5 text-[12.5px] text-ink-3">{t.type === 'dividend' ? (t.reinvested ? `Reinvested, ${t.qty} shares` : 'Paid out') : `${t.qty} at ${formatMoney(t.price, { currency: t.currency })}`}
                {t.currency !== 'CAD' && <> · {formatMoney((t.type === 'dividend' ? t.amount : t.qty * t.price) * t.rate)} at the time</>}
                {r && <> · now {r.qty} held, avg {formatMoney(r.avgO, { currency: t.currency })}</>}</p>
            </div>
          )
        })}
      </SidePanel>
    </div>
  )
}
