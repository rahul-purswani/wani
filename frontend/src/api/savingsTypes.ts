import type { Currency } from '@/lib/format'

export type AccountType = 'Checking' | 'Savings' | 'High yield savings' | 'TFSA' | 'FHSA' | 'RRSP' | 'Other'
export type Owner = 'me' | 'wife' | 'joint'

export interface Account {
  id: string
  name: string
  type: AccountType
  institution: string
  owner: Owner
  currency: Currency
  /** Yearly interest rate in percent, optional */
  interestRate?: number
  /** Counts toward the emergency-money figure */
  emergency: boolean
  archived?: boolean
}

/** The cash part of an account on a date, in the account's own currency. History is kept. */
export interface BalanceEntry {
  id: string
  accountId: string
  date: string
  balance: number
  /** Rate to CAD when it was entered (1 for CAD) */
  rate: number
  deleted?: boolean
}

export type MoveType = 'deposit' | 'withdrawal' | 'transfer' | 'interest'

/** Money in and out. A transfer between our own accounts is not income or an expense. */
export interface Move {
  id: string
  date: string
  type: MoveType
  /** The account: receives a deposit or interest, pays out a withdrawal or a transfer */
  accountId: string
  toAccountId?: string
  /** In the account's own currency, always positive */
  amount: number
  rate: number
  note?: string
  deleted?: boolean
}

export interface SavingsSettings {
  accountTypes: AccountType[]
  /** Months of spending the emergency fund should cover */
  emergencyGoalMonths: number
  /** Planned savings per month (the Income page budget will own this once it has savings targets) */
  monthlySavingsTarget: number
  /** Optional, from the Service Canada statement */
  cppPensionEstimate?: number
}

export interface SavingsData {
  accounts: Account[]
  balances: BalanceEntry[]
  moves: Move[]
  settings: SavingsSettings
  /** Placeholder until the Investments page exists: value of the invested part of each account, in CAD today */
  investedCad: Record<string, number>
  latestRates: Record<Currency, number>
}

export const GROUP_OF: Record<AccountType, 'Cash' | 'Savings' | 'Registered' | 'Other'> = {
  Checking: 'Cash', Savings: 'Savings', 'High yield savings': 'Savings', TFSA: 'Registered', FHSA: 'Registered', RRSP: 'Registered', Other: 'Other',
}
