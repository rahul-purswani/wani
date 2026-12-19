import type { Currency } from '@/lib/format'

export type Earner = 'me' | 'wife'
export type TradeType = 'buy' | 'sell' | 'dividend'

export interface Security {
  ticker: string
  name: string
  currency: Currency
  kind: 'Stock' | 'ETF' | 'Fund'
}

/** One buy, sell or dividend. Holdings, average cost and gains are calculated from these. */
export interface Trade {
  id: string
  date: string
  type: TradeType
  ticker: string
  /** Shares: bought or sold. Not used for a dividend that was paid out. */
  qty: number
  /** Price per share, in the security's currency. For a dividend: not used. */
  price: number
  fees: number
  /** Dividend only: gross amount received */
  amount: number
  /** Dividend only: tax withheld */
  tax: number
  /** Dividend only: true when the money bought more shares (qty then holds the shares bought) */
  reinvested: boolean
  accountId: string
  owner: Earner
  currency: Currency
  /** Exchange rate to CAD on that date, entered by hand */
  rate: number
  deleted?: boolean
}

export interface Price { id: string; ticker: string; date: string; price: number; rate: number }

export type PayoutSchedule = 'Monthly' | 'Every 3 months' | 'Every 6 months' | 'Yearly' | 'Only at maturity'

export interface Payout {
  id: string
  date: string
  expected: number
  received?: number
  status: 'pending' | 'confirmed'
}

export interface FixedInvestment {
  id: string
  name: string
  accountId: string
  owner: Earner
  currency: Currency
  amount: number
  start: string
  maturity: string
  /** Yearly rate in percent */
  rate: number
  schedule: PayoutSchedule
  rateToCad: number
  payouts: Payout[]
  /** Payout dates up to this one already have an entry */
  lastGenerated: string
  deleted?: boolean
}

export interface OtherValue { id: string; date: string; value: number; rate: number; deleted?: boolean }
export interface OtherInvestment {
  id: string
  name: string
  owner: Earner
  currency: Currency
  /** What we put in, in the original currency, entered once and edited when more goes in */
  putIn: number
  values: OtherValue[]
  deleted?: boolean
}

export type RegisteredType = 'TFSA' | 'RRSP' | 'FHSA'
export interface RoomStart { start: number; asOf: string }

export interface InvestSettings {
  /** Yearly limits, edited each year */
  limits: Record<RegisteredType, number>
  /** Each person's room on a date, from the CRA figures */
  room: Record<Earner, Partial<Record<RegisteredType, RoomStart>>>
}

export interface InvestData {
  securities: Security[]
  trades: Trade[]
  prices: Price[]
  fixed: FixedInvestment[]
  other: OtherInvestment[]
  settings: InvestSettings
  latestRates: Record<Currency, number>
}

export const SCHEDULE_MONTHS: Record<PayoutSchedule, number> = { Monthly: 1, 'Every 3 months': 3, 'Every 6 months': 6, Yearly: 12, 'Only at maturity': 0 }
export const SCHEDULES = Object.keys(SCHEDULE_MONTHS) as PayoutSchedule[]
