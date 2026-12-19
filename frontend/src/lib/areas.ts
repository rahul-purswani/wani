import {
  LayoutDashboard, Receipt, PiggyBank, TrendingUp, Wallet, Target, Landmark, FileText,
  type LucideIcon,
} from 'lucide-react'

export type AreaKey = 'summary' | 'income' | 'expenses' | 'savings' | 'investments'

export interface Area {
  key: AreaKey
  label: string
  path: string
  icon: LucideIcon
  /** CSS colour for the area hue (tiles and tags set --h from this) */
  hue: string
}

// Same icon in sidebar, page icon tile and tiles (design_system.md 4.2).
export const AREAS: Record<AreaKey, Area> = {
  summary: { key: 'summary', label: 'Summary', path: '/summary', icon: LayoutDashboard, hue: 'var(--ink)' },
  income: { key: 'income', label: 'Income', path: '/income', icon: Wallet, hue: 'var(--income)' },
  expenses: { key: 'expenses', label: 'Expenses', path: '/expenses', icon: Receipt, hue: 'var(--expense)' },
  savings: { key: 'savings', label: 'Savings', path: '/savings', icon: PiggyBank, hue: 'var(--savings)' },
  investments: { key: 'investments', label: 'Investments', path: '/investments', icon: TrendingUp, hue: 'var(--invest)' },
}

export const MONEY_AREAS: AreaKey[] = ['income', 'expenses', 'savings', 'investments']

// Not built yet: dimmed, not clickable, and no colour assigned (open item in section 15).
export const LATER = [
  { label: 'Goals', icon: Target },
  { label: 'Net worth', icon: Landmark },
  { label: 'Taxes', icon: FileText },
]
