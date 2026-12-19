// Shapes follow docs/Data Model.md (income_me.csv, income_wife.csv): a paycheque is several rows sharing one id,
// here grouped as one object. Income is CAD only for now.
export type Earner = 'me' | 'wife'

export interface EarningLine { category: string; amount: number }
export interface DeductionLine { label: string; group: string; amount: number }

export interface Paycheque {
  id: string
  who: Earner
  employer: string
  payDate: string
  periodStart: string
  periodEnd: string
  earnings: EarningLine[]
  deductions: DeductionLine[]
  /** What reached the bank */
  net: number
  account?: string
  status: 'pending' | 'confirmed'
  deleted?: boolean
}

export interface OtherIncome {
  id: string
  date: string
  who: Earner
  type: string
  source: string
  amount: number
  note?: string
  deleted?: boolean
}

export type Schedule = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly'

/** One template per person: employer, usual lines and the pay schedule. */
export interface PaychequeTemplate {
  who: Earner
  employer: string
  schedule: Schedule
  /** A known pay date, used to place future pay dates */
  anchor: string
  earnings: EarningLine[]
  deductions: DeductionLine[]
  account?: string
}

export interface IncomeSettings {
  earningCategories: string[]
  otherIncomeTypes: string[]
  deductionGroups: string[]
  /** Yearly maximum contributions. They change each year, so they are settings. */
  cppMax: number
  eiMax: number
  accounts: string[]
}

export interface IncomeData {
  paycheques: Paycheque[]
  other: OtherIncome[]
  templates: PaychequeTemplate[]
  settings: IncomeSettings
}
