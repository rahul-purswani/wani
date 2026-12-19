import type { Account, BalanceEntry, Move, SavingsData } from '@/api/savingsTypes'
import { GROUP_OF } from '@/api/savingsTypes'
import { addMonths, daysBetween } from './dates'
import { inSpan, type Span } from './ranges'

export const live = <T extends { deleted?: boolean }>(xs: T[]) => xs.filter((x) => !x.deleted)

export function balancesOf(data: SavingsData, accountId: string): BalanceEntry[] {
  return live(data.balances).filter((b) => b.accountId === accountId).sort((a, b) => a.date.localeCompare(b.date))
}
export const latestBalance = (data: SavingsData, accountId: string) => balancesOf(data, accountId).at(-1)

/** Effect of one move on one account, in the account's own currency. */
function effect(m: Move, accountId: string) {
  if (m.type === 'transfer') return m.accountId === accountId ? -m.amount : m.toAccountId === accountId ? m.amount : 0
  if (m.accountId !== accountId) return 0
  return m.type === 'withdrawal' ? -m.amount : m.amount
}
export const movesFor = (data: SavingsData, accountId: string) =>
  live(data.moves).filter((m) => m.accountId === accountId || m.toAccountId === accountId)

/**
 * What the balance should be now: the last entered balance plus money in and out since then.
 * Not meaningful for a chequing account, which is fed by pay and spending and is only entered.
 */
export function expectedBalance(data: SavingsData, acc: Account) {
  const last = latestBalance(data, acc.id)
  if (!last || acc.type === 'Checking') return null
  const since = movesFor(data, acc.id).filter((m) => m.date > last.date)
  return last.balance + since.reduce((a, m) => a + effect(m, acc.id), 0)
}

/** For a new balance entered on `date`: expected from the previous entry plus the moves between. */
export function expectedOn(data: SavingsData, acc: Account, date: string) {
  const prev = balancesOf(data, acc.id).filter((b) => b.date < date).at(-1)
  if (!prev || acc.type === 'Checking') return null
  const between = movesFor(data, acc.id).filter((m) => m.date > prev.date && m.date <= date)
  return { prev, expected: prev.balance + between.reduce((a, m) => a + effect(m, acc.id), 0), hadActivity: between.length > 0 }
}

export interface AccountRow {
  acc: Account
  balance: number
  balanceDate?: string
  /** Cash part in CAD today */
  cashCad: number
  /** Invested part in CAD today (from the Investments page) */
  investedCad: number
  totalCad: number
  /** CAD put in: opening balance plus money moved in, less money taken out, each at its rate then */
  putInCad: number
  putInOriginal: number
  changeCad: number
  growthCad: number
  fxCad: number
  staleDays: number | null
}

export function accountRows(data: SavingsData, today: string): AccountRow[] {
  return live(data.accounts.map((a) => ({ ...a, deleted: a.archived }))).map((acc): AccountRow => {
    const bals = balancesOf(data, acc.id)
    const last = bals.at(-1)
    const first = bals[0]
    const rateNow = data.latestRates[acc.currency]
    const balance = last?.balance ?? 0
    const cashCad = balance * rateNow
    const invested = data.investedCad[acc.id] ?? 0

    // Put in: opening balance at its entry rate, then net moves (not interest) at their rates
    let putInOriginal = first?.balance ?? 0
    let putInCad = (first?.balance ?? 0) * (first?.rate ?? 1)
    for (const m of movesFor(data, acc.id).filter((x) => x.type !== 'interest' && (!first || x.date > first.date))) {
      const e = effect(m, acc.id)
      putInOriginal += e
      putInCad += e * m.rate
    }
    const changeCad = cashCad - putInCad
    const growthOriginal = balance - putInOriginal
    const growthCad = growthOriginal * (putInOriginal ? putInCad / putInOriginal : rateNow)
    return {
      acc, balance, balanceDate: last?.date, cashCad, investedCad: invested, totalCad: cashCad + invested,
      putInCad, putInOriginal, changeCad, growthCad, fxCad: changeCad - growthCad,
      staleDays: last ? daysBetween(last.date, today) : null,
    }
  })
}

export const groupOf = (acc: Account) => GROUP_OF[acc.type]

/** Contribution to the savings pool from one move, in CAD at entry. Transfers between savings accounts net to zero. */
export function savingsFlow(data: SavingsData, m: Move): number {
  const type = (id?: string) => data.accounts.find((a) => a.id === id)?.type
  const cash = (id?: string) => type(id) === 'Checking'
  if (m.type === 'interest') return 0
  if (m.type === 'deposit') return cash(m.accountId) ? 0 : m.amount * m.rate
  if (m.type === 'withdrawal') return cash(m.accountId) ? 0 : -m.amount * m.rate
  if (cash(m.accountId) && !cash(m.toAccountId)) return m.amount * m.rate
  if (!cash(m.accountId) && cash(m.toAccountId)) return -m.amount * m.rate
  return 0
}

export function contributions(data: SavingsData, span: Span) {
  return live(data.moves).filter((m) => inSpan(m.date, span)).reduce((a, m) => a + savingsFlow(data, m), 0)
}

export function interestByAccount(data: SavingsData, span: Span): [string, number][] {
  const m = new Map<string, number>()
  for (const x of live(data.moves).filter((x) => x.type === 'interest' && inSpan(x.date, span))) {
    m.set(x.accountId, (m.get(x.accountId) ?? 0) + x.amount * x.rate)
  }
  return [...m].map(([id, v]) => [data.accounts.find((a) => a.id === id)?.name ?? id, v] as [string, number]).sort((a, b) => b[1] - a[1])
}

/** Total cash and savings in CAD (today's rates) at the end of each month, using the last entry on or before it. */
export function totalOverTime(data: SavingsData, today: string, months = 12) {
  const labels: string[] = []
  const values: number[] = []
  for (let i = months - 1; i >= 0; i--) {
    const monthStart = addMonths(today.slice(0, 8) + '01', -i)
    const end = i === 0 ? today : addMonthsEnd(monthStart)
    let total = 0
    let any = false
    for (const acc of data.accounts) {
      const b = balancesOf(data, acc.id).filter((x) => x.date <= end).at(-1)
      if (b) { any = true; total += b.balance * data.latestRates[acc.currency] }
    }
    labels.push(new Intl.DateTimeFormat('en-CA', { month: 'short' }).format(new Date(`${monthStart}T12:00:00`)))
    values.push(any ? Math.round(total) : NaN)
  }
  return { labels, values }
}
function addMonthsEnd(monthStart: string) {
  const next = addMonths(monthStart, 1)
  const d = new Date(`${next}T12:00:00`)
  d.setDate(0)
  return d.toISOString().slice(0, 10)
}
