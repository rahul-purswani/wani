import { addDays, addMonths, daysInMonth, todayISO, weekStart } from '@/lib/dates'
import type { Expense, ExpenseData, FixedRule, PlannedExpense } from './types'

// Deterministic fake data relative to today, standing in for sample-data/*.csv until the backend exists.
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
}

export const SAMPLE_NET_INCOME_PER_MONTH = 8400 // placeholder until the Income page exists

const SUBS = [
  { name: 'Rent', basicLiving: true }, { name: 'Grocery', basicLiving: true },
  { name: 'Utilities', basicLiving: true }, { name: 'Car insurance', basicLiving: true },
  { name: 'Loan', basicLiving: true }, { name: 'Gas', basicLiving: true },
  { name: 'Eating out', basicLiving: false }, { name: 'Shopping', basicLiving: false },
  { name: 'Gifts', basicLiving: false },
]

const VARIABLE: { sub: string; cat: string; merchants: string[]; min: number; max: number; perWeek: number }[] = [
  { sub: 'Grocery', cat: 'Essentials', merchants: ['Farmers market', 'No Frills', 'Loblaws', 'Costco'], min: 45, max: 150, perWeek: 2 },
  { sub: 'Eating out', cat: 'Wants', merchants: ['Pizza Nova', 'Tim Hortons', 'Sushi Bar', 'Thai Express'], min: 14, max: 70, perWeek: 1.5 },
  { sub: 'Gas', cat: 'Essentials', merchants: ['Shell', 'Petro-Canada'], min: 45, max: 80, perWeek: 0.6 },
  { sub: 'Shopping', cat: 'Wants', merchants: ['Amazon', 'Winners', 'Canadian Tire', 'Indigo'], min: 20, max: 140, perWeek: 0.6 },
  { sub: 'Gifts', cat: 'Wants', merchants: ['Etsy', 'Indigo'], min: 25, max: 90, perWeek: 0.12 },
]
const WHO = ['me', 'wife', 'shared'] as const

function build(): ExpenseData {
  const today = todayISO()
  const r = rng(42)
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]
  const expenses: Expense[] = []
  let n = 1
  const add = (e: Partial<Expense> & Pick<Expense, 'date' | 'merchant' | 'category' | 'subcategory' | 'who' | 'amount'>) => {
    const currency = e.currency ?? 'CAD'
    const rate = e.rate ?? 1
    expenses.push({
      id: `e${n++}`, type: 'expense', currency, rate, status: 'confirmed',
      amountCad: Math.round(e.amount * rate * 100) / 100, ...e,
    })
  }

  // Variable spending, week by week for ~40 weeks
  for (let w = 40; w >= 0; w--) {
    const ws = addDays(weekStart(today), -7 * w)
    for (const v of VARIABLE) {
      let count = Math.floor(v.perWeek) + (r() < v.perWeek % 1 ? 1 : 0)
      while (count--) {
        const date = addDays(ws, Math.floor(r() * 7))
        if (date > today) continue
        add({
          date, merchant: pick(v.merchants), category: v.cat, subcategory: v.sub, who: pick(WHO),
          amount: Math.round((v.min + r() * (v.max - v.min)) * 100) / 100,
          account: pick(['Debit', 'Visa', 'Mastercard']),
        })
      }
    }
  }
  // A few refunds and foreign-currency entries
  add({ date: addDays(today, -9), type: 'refund', merchant: 'Winners', category: 'Wants', subcategory: 'Shopping', who: 'wife', amount: 79, note: 'Returned jacket' })
  add({ date: addDays(today, -20), merchant: 'Reliance Fresh', category: 'Essentials', subcategory: 'Grocery', who: 'shared', amount: 8200, currency: 'INR', rate: 0.0165, note: 'Family visit' })
  add({ date: addDays(today, -35), merchant: 'Apple', category: 'Wants', subcategory: 'Shopping', who: 'me', amount: 129, currency: 'USD', rate: 1.37 })

  // Fixed expenses: confirmed for past months, pending for due dates this month not yet reviewed
  const fixedRules: FixedRule[] = [
    { id: 'f1', name: 'Rent', amount: 2400, category: 'Needs', subcategory: 'Rent', who: 'shared', schedule: 'monthly', day: 1, start: addMonths(today, -12) },
    { id: 'f2', name: 'Hydro bill', amount: 118.2, category: 'Needs', subcategory: 'Utilities', who: 'shared', schedule: 'monthly', day: 9, start: addMonths(today, -12) },
    { id: 'f3', name: 'Car insurance', amount: 165, category: 'Needs', subcategory: 'Car insurance', who: 'me', schedule: 'monthly', day: 15, start: addMonths(today, -12) },
    { id: 'f4', name: 'Car loan', amount: 380, category: 'Needs', subcategory: 'Loan', who: 'me', schedule: 'monthly', day: 20, start: addMonths(today, -12) },
  ]
  const thisMonth = today.slice(0, 7)
  for (let m = 8; m >= 0; m--) {
    const base = addMonths(today.slice(0, 8) + '01', -m)
    for (const f of fixedRules) {
      const date = base.slice(0, 8) + String(Math.min(f.day, daysInMonth(base))).padStart(2, '0')
      if (date > today) continue
      add({
        date, merchant: f.name, category: f.category, subcategory: f.subcategory, who: f.who,
        amount: f.amount + (f.name === 'Hydro bill' ? Math.round((r() - 0.5) * 30 * 100) / 100 : 0),
        fixedRuleId: f.id, status: date.startsWith(thisMonth) ? 'pending' : 'confirmed',
      })
    }
  }

  const planned: PlannedExpense[] = [
    { id: 'p1', name: 'Vacation to Lisbon', estimate: 3200, targetDate: addMonths(today, 4), category: 'Wants', subcategory: 'Shopping', status: 'planned', setAsidePerMonth: 640 },
    { id: 'p2', name: 'Winter tires', estimate: 900, targetDate: addMonths(today, 1), category: 'Needs', subcategory: 'Gas', status: 'planned' },
    { id: 'p3', name: 'Black Friday: laptop', estimate: 1500, targetDate: addDays(today, -25), category: 'Wants', subcategory: 'Shopping', status: 'planned' },
  ]
  // Black Friday plan has a linked actual
  add({ date: addDays(today, -25), merchant: 'Best Buy', category: 'Wants', subcategory: 'Shopping', who: 'me', amount: 1349, planId: 'p3' })

  expenses.sort((a, b) => b.date.localeCompare(a.date))
  return {
    expenses, fixedRules, planned,
    settings: {
      categories: ['Needs', 'Essentials', 'Wants'],
      subcategories: SUBS,
      accounts: ['Debit', 'Visa', 'Mastercard', 'Cash'],
      budget: { Rent: 2400, Grocery: 700, Utilities: 200, 'Car insurance': 165, Loan: 380, Gas: 200, 'Eating out': 300, Shopping: 250, Gifts: 100 },
      latestRates: { CAD: 1, USD: 1.38, INR: 0.0163 },
    },
  }
}

export const sampleData = build
