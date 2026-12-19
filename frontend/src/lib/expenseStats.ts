import type { Expense, ExpenseData } from '@/api/types'
import { addDays, addMonths, daysInMonth, monthKey, weekStart } from './dates'
import { formatDate } from './format'
import type { PersonId } from './people'
import { inSpan, spanDays, type Span } from './ranges'

export type WhoFilter = 'all' | PersonId

/** Refunds reduce spending in their category (Expenses spec). */
export const signed = (e: Expense) => (e.type === 'refund' ? -e.amountCad : e.amountCad)
export const sum = (list: Expense[]) => list.reduce((a, e) => a + signed(e), 0)

/** Only confirmed, not deleted entries count in totals (pending fixed expenses do not). */
export function counted(data: ExpenseData, who: WhoFilter = 'all') {
  return data.expenses.filter((e) => !e.deleted && e.status === 'confirmed' && (who === 'all' || e.who === who))
}
export const within = (list: Expense[], s: Span) => list.filter((e) => inSpan(e.date, s))

export function groupSum(list: Expense[], key: (e: Expense) => string | undefined): [string, number][] {
  const m = new Map<string, number>()
  for (const e of list) {
    const k = key(e)
    if (!k) continue
    m.set(k, (m.get(k) ?? 0) + signed(e))
  }
  return [...m].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
}

export interface Bucket { label: string; start: string; end: string }

/** Weekly buckets (Mon to Sun) for spans up to ~100 days, monthly beyond. */
export function buckets(s: Span): { kind: 'week' | 'month'; items: Bucket[] } {
  const items: Bucket[] = []
  if (spanDays(s) <= 100) {
    for (let w = weekStart(s.start); w <= s.end; w = addDays(w, 7)) {
      items.push({ label: formatDate(w), start: w, end: addDays(w, 6) })
    }
    return { kind: 'week', items }
  }
  for (let m = s.start.slice(0, 7) + '-01'; m <= s.end; m = addMonths(m, 1)) {
    items.push({
      label: new Intl.DateTimeFormat('en-CA', { month: 'short' }).format(new Date(`${m}T12:00:00`)),
      start: m, end: m.slice(0, 8) + String(daysInMonth(m)).padStart(2, '0'),
    })
  }
  return { kind: 'month', items }
}

export function bucketTotals(list: Expense[], items: Bucket[]) {
  return items.map((b) => Math.round(sum(list.filter((e) => e.date >= b.start && e.date <= b.end))))
}

/** What changed most versus the previous period, by subcategory. */
export function biggestChanges(cur: Expense[], prev: Expense[]) {
  const a = new Map(groupSum(cur, (e) => e.subcategory))
  const b = new Map(groupSum(prev, (e) => e.subcategory))
  const names = new Set([...a.keys(), ...b.keys()])
  return [...names]
    .map((name) => ({ name, now: a.get(name) ?? 0, before: b.get(name) ?? 0, delta: (a.get(name) ?? 0) - (b.get(name) ?? 0) }))
    .filter((r) => Math.abs(r.delta) >= 1)
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))
    .slice(0, 5)
}

export type BudgetStatus = 'paid' | 'due' | 'on-track' | 'ahead' | 'over'
export interface BudgetRow {
  name: string; spent: number; budget: number; fixed: boolean; status: BudgetStatus; overBy?: number
}

/** Budget status words come from design_system 14.2. Fixed costs show Paid or Due, variable rows show a pace marker. */
export function budgetRows(data: ExpenseData, today: string, who: WhoFilter = 'all'): { rows: BudgetRow[]; pace: number; day: number; days: number } {
  const month = monthKey(today)
  const day = Number(today.slice(8, 10))
  const days = daysInMonth(today)
  const pace = day / days
  const monthEntries = data.expenses.filter((e) => !e.deleted && monthKey(e.date) === month && (who === 'all' || e.who === who))
  const fixedSubs = new Set(data.fixedRules.map((f) => f.subcategory))
  const rows = Object.entries(data.settings.budget).map(([name, budget]): BudgetRow => {
    const mine = monthEntries.filter((e) => e.subcategory === name)
    const spent = sum(mine.filter((e) => e.status === 'confirmed'))
    const fixed = fixedSubs.has(name)
    if (fixed) {
      const due = mine.some((e) => e.status === 'pending')
      return { name, spent, budget, fixed, status: due ? 'due' : 'paid' }
    }
    const ratio = budget ? spent / budget : 0
    const status: BudgetStatus = spent > budget ? 'over' : ratio >= 0.85 || ratio - pace > 0.2 ? 'ahead' : 'on-track'
    return { name, spent, budget, fixed, status, overBy: spent > budget ? spent - budget : undefined }
  })
  return { rows, pace, day, days }
}

/** Fixed rule occurrences per month for the next n months, plus planned expenses by target month. */
export function projections(data: ExpenseData, today: string, n = 6) {
  const months = Array.from({ length: n }, (_, i) => addMonths(today.slice(0, 8) + '01', i + 1).slice(0, 7))
  const fixed = months.map(() => 0)
  const planned = months.map(() => 0)
  months.forEach((m, i) => {
    for (const f of data.fixedRules) {
      if (f.end && f.end < `${m}-01`) continue
      fixed[i] += f.schedule === 'weekly' ? f.amount * 4.33 : f.amount
    }
    for (const p of data.planned) {
      if (p.status === 'planned' && p.targetDate.slice(0, 7) === m) planned[i] += p.estimate
    }
  })
  return { months, fixed: fixed.map(Math.round), planned: planned.map(Math.round) }
}
