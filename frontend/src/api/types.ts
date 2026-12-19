import type { Currency } from '@/lib/format'
import type { PersonId } from '@/lib/people'

// Shapes follow docs/Data Model.md so the real API can replace the sample data without touching pages.
export interface Expense {
  id: string
  date: string // YYYY-MM-DD
  type: 'expense' | 'refund'
  merchant: string
  category: string
  subcategory: string
  who: PersonId
  account?: string
  /** Amount in its original currency, always positive. Refunds are signed by `type`. */
  amount: number
  currency: Currency
  /** Rate to CAD entered by hand at the time (1 for CAD) */
  rate: number
  /** CAD at entry (positive) */
  amountCad: number
  status: 'pending' | 'confirmed'
  planId?: string
  fixedRuleId?: string
  note?: string
  deleted?: boolean
}

export interface FixedRule {
  id: string
  name: string
  amount: number
  category: string
  subcategory: string
  who: PersonId
  schedule: 'weekly' | 'monthly'
  /** Day of month (monthly) */
  day: number
  start: string
  end?: string
}

export interface PlannedExpense {
  id: string
  name: string
  estimate: number
  targetDate: string
  category: string
  subcategory: string
  status: 'planned' | 'done' | 'cancelled'
  setAsidePerMonth?: number
}

export interface ExpenseSettings {
  categories: string[]
  subcategories: { name: string; basicLiving: boolean }[]
  accounts: string[]
  /** Monthly budget per subcategory, CAD (Budget is set on the Income page; Data Model: budget.csv) */
  budget: Record<string, number>
  /** Latest saved rate to CAD per currency, for "Today in CAD" and form prefill */
  latestRates: Record<Currency, number>
}

export interface ExpenseData {
  expenses: Expense[]
  fixedRules: FixedRule[]
  planned: PlannedExpense[]
  settings: ExpenseSettings
}
