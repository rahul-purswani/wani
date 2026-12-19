import type { Account } from '@/api/savingsTypes'
import type { Earner, FixedInvestment, InvestData, OtherInvestment, Payout, Trade } from '@/api/investTypes'
import { SCHEDULE_MONTHS } from '@/api/investTypes'
import type { Currency } from '@/lib/format'
import { addDays, addMonths, daysBetween } from './dates'
import { inSpan, type Span } from './ranges'

export const live = <T extends { deleted?: boolean }>(xs: T[]) => xs.filter((x) => !x.deleted)
export const REGISTERED = ['TFSA', 'RRSP', 'FHSA']
export const round2 = (n: number) => Math.round(n * 100) / 100

export function latestPrice(data: InvestData, ticker: string) {
  return data.prices.filter((p) => p.ticker === ticker).sort((a, b) => a.date.localeCompare(b.date)).at(-1)
}
export const securityOf = (data: InvestData, ticker: string) => data.securities.find((s) => s.ticker === ticker)

/** Shares bought through a trade: a buy, or a reinvested dividend. */
const buys = (t: Trade) => t.type === 'buy' || (t.type === 'dividend' && t.reinvested)
/** Cost of a purchase in the security's currency, fees included. A reinvested dividend costs what it paid. */
const costOf = (t: Trade) => (t.type === 'dividend' ? t.amount - t.tax : t.qty * t.price + t.fees)

export interface SaleRecord {
  tradeId: string; date: string; ticker: string; owner: Earner; accountId: string
  gainCad: number; superficial: boolean; taxed: boolean
}
export interface Holding {
  key: string; ticker: string; owner: Earner; name: string; currency: Currency; kind: string
  qty: number
  avgCostOrig: number; avgCostCad: number
  price: number; priceDate?: string; priceStale: number | null
  valueOrig: number; valueCad: number
  costOrig: number; costCad: number
  gainCad: number; returnPct: number | null
  /** Gain from the investment itself and from the exchange rate, in CAD */
  investGainCad: number; fxGainCad: number
  accountIds: string[]
}

export function compute(data: InvestData, accounts: Account[], today: string) {
  const trades = live(data.trades).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const taxedAcc = (id: string) => !REGISTERED.includes(accounts.find((a) => a.id === id)?.type ?? '')
  const state = new Map<string, { qty: number; costO: number; costC: number; accounts: Set<string>; ticker: string; owner: Earner }>()
  const sales: SaleRecord[] = []
  const running = new Map<string, { qty: number; avgO: number; avgC: number }>() // by trade id, after that trade

  for (const t of trades) {
    const key = `${t.ticker}|${t.owner}`
    const st = state.get(key) ?? { qty: 0, costO: 0, costC: 0, accounts: new Set<string>(), ticker: t.ticker, owner: t.owner }
    state.set(key, st)
    if (buys(t)) {
      const c = costOf(t)
      st.qty += t.qty; st.costO += c; st.costC += c * t.rate; st.accounts.add(t.accountId)
    } else if (t.type === 'sell' && st.qty > 0) {
      const sold = Math.min(t.qty, st.qty)
      const avgC = st.costC / st.qty
      const proceedsCad = (sold * t.price - t.fees) * t.rate
      const gain = proceedsCad - avgC * sold
      const superficial = false
      sales.push({ tradeId: t.id, date: t.date, ticker: t.ticker, owner: t.owner, accountId: t.accountId, gainCad: gain, superficial, taxed: taxedAcc(t.accountId) })
      st.costO -= (st.costO / st.qty) * sold; st.costC -= avgC * sold; st.qty -= sold
    }
    running.set(t.id, { qty: st.qty, avgO: st.qty ? st.costO / st.qty : 0, avgC: st.qty ? st.costC / st.qty : 0 })
  }
  // A loss is superficial if a purchase happened within 30 days either side and shares were still held after. Re-run with final state.
  for (const s of sales) {
    if (s.gainCad >= 0) { s.superficial = false; continue }
    const near = trades.some((b) => b.ticker === s.ticker && buys(b) && b.id !== s.tradeId && Math.abs(daysBetween(b.date, s.date)) <= 30)
    const heldAfter = (state.get(`${s.ticker}|${s.owner}`)?.qty ?? 0) > 0
    s.superficial = near && heldAfter
  }

  const holdings: Holding[] = [...state.values()].filter((s) => s.qty > 1e-9).map((st): Holding => {
    const sec = securityOf(data, st.ticker)
    const lp = latestPrice(data, st.ticker)
    const cur = sec?.currency ?? 'CAD'
    const price = lp?.price ?? 0
    const rateNow = data.latestRates[cur]
    const valueOrig = st.qty * price
    const valueCad = valueOrig * rateNow
    const investGainCad = (valueOrig - st.costO) * (st.costO ? st.costC / st.costO : rateNow)
    const gainCad = valueCad - st.costC
    return {
      key: `${st.ticker}|${st.owner}`, ticker: st.ticker, owner: st.owner, name: sec?.name ?? st.ticker, currency: cur, kind: sec?.kind ?? 'Stock',
      qty: st.qty, avgCostOrig: st.costO / st.qty, avgCostCad: st.costC / st.qty,
      price, priceDate: lp?.date, priceStale: lp ? daysBetween(lp.date, today) : null,
      valueOrig, valueCad, costOrig: st.costO, costCad: st.costC, gainCad, returnPct: st.costC > 0 ? gainCad / st.costC : null,
      investGainCad, fxGainCad: gainCad - investGainCad, accountIds: [...st.accounts],
    }
  }).sort((a, b) => b.valueCad - a.valueCad)

  return { holdings, sales, running }
}

/** Qty of a security held in each account today, valued at the latest price and rate. */
export function stockValueByAccount(data: InvestData): Record<string, number> {
  const qty = new Map<string, number>()
  for (const t of live(data.trades)) {
    const k = `${t.accountId}|${t.ticker}`
    const d = buys(t) ? t.qty : t.type === 'sell' ? -t.qty : 0
    qty.set(k, (qty.get(k) ?? 0) + d)
  }
  const out: Record<string, number> = {}
  for (const [k, q] of qty) {
    const [acc, ticker] = k.split('|')
    const sec = securityOf(data, ticker)
    const p = latestPrice(data, ticker)?.price ?? 0
    out[acc] = (out[acc] ?? 0) + Math.max(q, 0) * p * data.latestRates[sec?.currency ?? 'CAD']
  }
  return out
}

export const isActive = (f: FixedInvestment, today: string) => !f.deleted && f.maturity >= today
export function fixedValueByAccount(data: InvestData, today: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const f of data.fixed.filter((x) => isActive(x, today))) out[f.accountId] = (out[f.accountId] ?? 0) + f.amount * data.latestRates[f.currency]
  return out
}
export function investedByAccount(data: InvestData, today: string): Record<string, number> {
  const out = stockValueByAccount(data)
  for (const [k, v] of Object.entries(fixedValueByAccount(data, today))) out[k] = (out[k] ?? 0) + v
  return out
}

/** Interest per payout, from the amount, rate and schedule. */
export function expectedPayout(f: Pick<FixedInvestment, 'amount' | 'rate' | 'schedule' | 'start' | 'maturity'>) {
  const m = SCHEDULE_MONTHS[f.schedule]
  if (m === 0) return round2(f.amount * (f.rate / 100) * (daysBetween(f.start, f.maturity) / 365))
  return round2(f.amount * (f.rate / 100) * (m / 12))
}
export function payoutDates(f: Pick<FixedInvestment, 'start' | 'maturity' | 'schedule'>): string[] {
  const m = SCHEDULE_MONTHS[f.schedule]
  if (m === 0) return [f.maturity]
  const out: string[] = []
  for (let i = 1; ; i++) {
    const d = addMonths(f.start, i * m)
    if (d > f.maturity) break
    out.push(d)
  }
  if (out.at(-1) !== f.maturity && f.maturity > (out.at(-1) ?? f.start)) out.push(f.maturity)
  return out
}
/** Pending payout entries for every payout date since the last time the app was opened. */
export function missingPayouts(f: FixedInvestment, today: string): Payout[] {
  const have = new Set(f.payouts.map((p) => p.date))
  return payoutDates(f).filter((d) => d <= today && !have.has(d)).map((d, i) => ({ id: `${f.id}-${d}-${i}`, date: d, expected: expectedPayout(f), status: 'pending' as const }))
}
export const interestReceived = (f: FixedInvestment, span?: Span) =>
  f.payouts.filter((p) => p.status === 'confirmed' && (!span || inSpan(p.date, span))).reduce((a, p) => a + (p.received ?? p.expected), 0)
export const interestToCome = (f: FixedInvestment) => {
  const done = new Set(f.payouts.filter((p) => p.status === 'confirmed').map((p) => p.date))
  return payoutDates(f).filter((d) => !done.has(d)).length * expectedPayout(f)
}

export const otherLatest = (o: OtherInvestment) => live(o.values).sort((a, b) => a.date.localeCompare(b.date)).at(-1)
export const otherValueCad = (data: InvestData, o: OtherInvestment) => (otherLatest(o)?.value ?? 0) * data.latestRates[o.currency]

/** Shares of one security held by one person at the end of a date, leaving out one trade (for editing). */
export function heldOn(data: InvestData, ticker: string, owner: Earner, date: string, exceptId?: string) {
  return live(data.trades).filter((t) => t.ticker === ticker && t.owner === owner && t.id !== exceptId && t.date <= date)
    .reduce((a, t) => a + (buys(t) ? t.qty : t.type === 'sell' ? -t.qty : 0), 0)
}

export function dividendsIn(data: InvestData, span: Span) {
  return live(data.trades).filter((t) => t.type === 'dividend' && inSpan(t.date, span))
}

/** Month-end value of all stock holdings and the net money put in so far, in CAD (prices and rates as entered at the time). */
export function valueOverTime(data: InvestData, today: string, months = 12, owner?: string | null) {
  const labels: string[] = []
  const worth: number[] = []
  const putIn: number[] = []
  const trades = live(data.trades).filter((t) => !owner || t.owner === owner)
  for (let i = months - 1; i >= 0; i--) {
    const first = addMonths(today.slice(0, 8) + '01', -i)
    const end = i === 0 ? today : addDays(addMonths(first, 1), -1)
    const qty = new Map<string, number>()
    let net = 0
    for (const t of trades.filter((x) => x.date <= end)) {
      const q = buys(t) ? t.qty : t.type === 'sell' ? -t.qty : 0
      qty.set(t.ticker, (qty.get(t.ticker) ?? 0) + q)
      if (buys(t)) net += costOf(t) * t.rate
      else if (t.type === 'sell') net -= (t.qty * t.price - t.fees) * t.rate
    }
    let value = 0
    for (const [tk, q] of qty) {
      const p = data.prices.filter((x) => x.ticker === tk && x.date <= end).sort((a, b) => a.date.localeCompare(b.date)).at(-1)
      if (p && q > 0) value += q * p.price * p.rate
    }
    labels.push(new Intl.DateTimeFormat('en-CA', { month: 'short' }).format(new Date(`${first}T12:00:00`)))
    worth.push(Math.round(value)); putIn.push(Math.round(net))
  }
  return { labels, worth, putIn }
}

/** Money moved into investment accounts in a span, in CAD at entry (transfers between investment accounts do not count). */
export function investedDeposits(
  moves: { date: string; type: string; accountId: string; toAccountId?: string; amount: number; rate: number; deleted?: boolean }[],
  accounts: Account[], span: Span, owner?: Earner | null,
) {
  const inv = new Set(accounts.filter((a) => !a.archived && ['TFSA', 'FHSA', 'RRSP', 'Other'].includes(a.type)).map((a) => a.id))
  return moves.filter((m) => !m.deleted && inSpan(m.date, span)).reduce((a, m) => {
    const into = m.type === 'deposit' ? m.accountId : m.type === 'transfer' ? m.toAccountId : undefined
    if (!into || !inv.has(into)) return a
    if (m.type === 'transfer' && inv.has(m.accountId)) return a
    if (owner && accounts.find((x) => x.id === into)?.owner !== owner) return a
    return a + m.amount * m.rate
  }, 0)
}
