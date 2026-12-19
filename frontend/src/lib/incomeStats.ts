import type { Earner, IncomeData, OtherIncome, Paycheque, PaychequeTemplate } from '@/api/incomeTypes'
import { addDays, addMonths } from './dates'
import { formatDate } from './format'
import { inSpan, type Span } from './ranges'
import { PAYS_PER_YEAR, payDates } from './schedule'

export type EarnerFilter = 'all' | Earner

export const gross = (p: Pick<Paycheque, 'earnings'>) => p.earnings.reduce((a, l) => a + l.amount, 0)
export const deductionsTotal = (p: Pick<Paycheque, 'deductions'>) => p.deductions.reduce((a, l) => a + l.amount, 0)
export const round2 = (n: number) => Math.round(n * 100) / 100

/** Only confirmed, not deleted entries count (pending paycheques wait for the weekend review). */
export function countedPay(data: IncomeData, who: EarnerFilter = 'all') {
  return data.paycheques.filter((p) => !p.deleted && p.status === 'confirmed' && (who === 'all' || p.who === who))
}
export function countedOther(data: IncomeData, who: EarnerFilter = 'all') {
  return data.other.filter((o) => !o.deleted && (who === 'all' || o.who === who))
}
export const payWithin = (list: Paycheque[], s: Span) => list.filter((p) => inSpan(p.payDate, s))
export const otherWithin = (list: OtherIncome[], s: Span) => list.filter((o) => inSpan(o.date, s))

export interface Totals { gross: number; deductions: number; net: number; other: number; income: number }
export function totals(pay: Paycheque[], other: OtherIncome[]): Totals {
  const g = pay.reduce((a, p) => a + gross(p), 0)
  const d = pay.reduce((a, p) => a + deductionsTotal(p), 0)
  const n = pay.reduce((a, p) => a + p.net, 0)
  const o = other.reduce((a, x) => a + x.amount, 0)
  return { gross: g, deductions: d, net: n, other: o, income: g + o }
}

export function byGroup(pay: Paycheque[]): [string, number][] {
  const m = new Map<string, number>()
  for (const p of pay) for (const l of p.deductions) m.set(l.group, (m.get(l.group) ?? 0) + l.amount)
  return [...m].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
}

/** Template net per pay date, used for expected income. */
export const templateGross = (t: PaychequeTemplate) => t.earnings.reduce((a, l) => a + l.amount, 0)
export const templateNet = (t: PaychequeTemplate) => templateGross(t) - t.deductions.reduce((a, l) => a + l.amount, 0)

/** Expected net pay per month from the pay schedules. */
export function expectedMonthlyNet(data: IncomeData, who: EarnerFilter = 'all') {
  return data.templates
    .filter((t) => who === 'all' || t.who === who)
    .reduce((a, t) => a + (templateNet(t) * PAYS_PER_YEAR[t.schedule]) / 12, 0)
}

/** Expected paycheques in the last year that were never logged (not even as pending). */
export function missingPaycheques(data: IncomeData, today: string, who: EarnerFilter = 'all') {
  const out: { who: Earner; date: string; employer: string }[] = []
  for (const t of data.templates) {
    if (who !== 'all' && t.who !== who) continue
    const have = new Set(data.paycheques.filter((p) => !p.deleted && p.who === t.who).map((p) => p.payDate))
    for (const d of payDates(t.schedule, t.anchor, addMonths(today, -12), today)) {
      if (!have.has(d)) out.push({ who: t.who, date: d, employer: t.employer })
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

/** The last confirmed take-home for a person, to catch a misplaced decimal. */
export function usualNet(data: IncomeData, who: Earner, exceptId?: string) {
  const last = data.paycheques.filter((p) => !p.deleted && p.who === who && p.id !== exceptId && p.status === 'confirmed')
  return last.length ? last[0].net : undefined
}

/**
 * Year-end estimate: logged paycheques this year, plus template paycheques for the pay dates still to come.
 * CPP and EI stop at their yearly maximum, so later paycheques carry less deduction.
 */
export function yearEnd(data: IncomeData, today: string, who: EarnerFilter = 'all') {
  const year = today.slice(0, 4)
  const end = `${year}-12-31`
  let g = 0, d = 0, n = 0
  const maxOut: { who: Earner; what: 'CPP' | 'EI'; date: string | null; reached: boolean }[] = []

  for (const t of data.templates) {
    if (who !== 'all' && t.who !== who) continue
    const logged = data.paycheques.filter((p) => !p.deleted && p.who === t.who && p.payDate.startsWith(year) && p.payDate <= today)
    g += logged.reduce((a, p) => a + gross(p), 0)
    d += logged.reduce((a, p) => a + deductionsTotal(p), 0)
    n += logged.reduce((a, p) => a + p.net, 0)

    const ytd = (group: string) => logged.reduce((a, p) => a + p.deductions.filter((l) => l.group === group).reduce((x, l) => x + l.amount, 0), 0)
    const ytdCpp = ytd('CPP'), ytdEi = ytd('EI')
    const future = payDates(t.schedule, t.anchor, addDays(today, 1), end)
    let cpp = ytdCpp, ei = ytdEi
    const hitAt: Record<'CPP' | 'EI', string | null> = { CPP: null, EI: null }
    // When did each maximum get reached in the paycheques already logged?
    const asc = [...logged].sort((a, b) => a.payDate.localeCompare(b.payDate))
    for (const [group, cap] of [['CPP', data.settings.cppMax], ['EI', data.settings.eiMax]] as const) {
      let run = 0
      for (const p of asc) {
        run += p.deductions.filter((l) => l.group === group).reduce((a, l) => a + l.amount, 0)
        if (!hitAt[group] && run >= cap - 0.01) hitAt[group] = p.payDate
      }
    }

    for (const date of future) {
      const lines = t.deductions.map((l) => {
        if (l.group !== 'CPP' && l.group !== 'EI') return l.amount
        const cur = l.group === 'CPP' ? cpp : ei
        const cap = l.group === 'CPP' ? data.settings.cppMax : data.settings.eiMax
        const amt = Math.max(0, Math.min(l.amount, cap - cur))
        if (l.group === 'CPP') cpp += amt; else ei += amt
        if (cap - (l.group === 'CPP' ? cpp : ei) < 0.01 && !hitAt[l.group]) hitAt[l.group] = date
        return amt
      })
      const ded = lines.reduce((a, x) => a + x, 0)
      g += templateGross(t); d += ded; n += templateGross(t) - ded
    }
    for (const what of ['CPP', 'EI'] as const) {
      const reached = (what === 'CPP' ? ytdCpp : ytdEi) >= (what === 'CPP' ? data.settings.cppMax : data.settings.eiMax) - 0.01
      maxOut.push({ who: t.who, what, date: hitAt[what], reached })
    }
  }
  const other = data.other.filter((o) => !o.deleted && o.date.startsWith(year) && (who === 'all' || o.who === who)).reduce((a, o) => a + o.amount, 0)
  return { gross: g, deductions: d, net: n, other, maxOut }
}

export const fmtDay = (iso: string) => formatDate(iso)
