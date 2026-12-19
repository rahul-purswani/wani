import { addDays, addMonths, todayISO } from '@/lib/dates'
import { payDates, periodFor } from '@/lib/schedule'
import type { DeductionLine, IncomeData, OtherIncome, Paycheque, PaychequeTemplate } from './incomeTypes'

const CPP_MAX = 4230.45 // Placeholder: check the current CRA figure and edit it in settings
const EI_MAX = 1123.07

const templates = (today: string): PaychequeTemplate[] => [
  {
    who: 'me', employer: 'Northwind Systems', schedule: 'biweekly', anchor: addDays(today, -((new Date().getDay() + 2) % 7)),
    earnings: [{ category: 'Regular pay', amount: 3150 }],
    deductions: [
      { label: 'Federal income tax', group: 'Income Tax', amount: 520 },
      { label: 'Provincial income tax', group: 'Income Tax', amount: 245 },
      { label: 'CPP', group: 'CPP', amount: 168 },
      { label: 'EI', group: 'EI', amount: 52 },
      { label: 'Health and dental', group: 'Benefits', amount: 38 },
      { label: 'Pension (RPP)', group: 'Pension', amount: 95 },
    ],
    account: 'Debit',
  },
  {
    who: 'wife', employer: 'Harbour Design Co.', schedule: 'semimonthly', anchor: `${today.slice(0, 8)}15`,
    earnings: [{ category: 'Regular pay', amount: 2400 }],
    deductions: [
      { label: 'Federal income tax', group: 'Income Tax', amount: 330 },
      { label: 'Provincial income tax', group: 'Income Tax', amount: 165 },
      { label: 'CPP', group: 'CPP', amount: 128 },
      { label: 'EI', group: 'EI', amount: 40 },
      { label: 'Health and dental', group: 'Benefits', amount: 25 },
    ],
    account: 'Debit',
  },
]

const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + x.amount, 0)

export function incomeSample(): IncomeData {
  const today = todayISO()
  const tpls = templates(today)
  const paycheques: Paycheque[] = []
  let n = 1

  for (const t of tpls) {
    const dates = payDates(t.schedule, t.anchor, addMonths(today, -12), today)
    const ytd: Record<string, number> = {} // CPP and EI stop at the yearly maximum
    dates.forEach((d, i) => {
      // One missed paycheque a few months back, so "never logged" has something to show
      if (t.who === 'wife' && d === dates[dates.length - 14]) return
      const year = d.slice(0, 4)
      const deductions: DeductionLine[] = t.deductions.map((l) => {
        const cap = l.group === 'CPP' ? CPP_MAX : l.group === 'EI' ? EI_MAX : Infinity
        const key = `${year}-${l.group}`
        const amount = Math.max(0, Math.min(l.amount, cap - (ytd[key] ?? 0)))
        ytd[key] = (ytd[key] ?? 0) + amount
        return { ...l, amount: Math.round(amount * 100) / 100 }
      })
      const p = periodFor(t.schedule, d)
      const gross = sum(t.earnings)
      paycheques.push({
        id: `pc${n++}`, who: t.who, employer: t.employer, payDate: d, periodStart: p.start, periodEnd: p.end,
        earnings: t.earnings, deductions, net: Math.round((gross - sum(deductions)) * 100) / 100,
        account: t.account,
        // Not reviewed yet: the most recent pay dates wait for confirmation
        status: i >= dates.length - 2 ? 'pending' : 'confirmed',
      })
    })
  }

  const other: OtherIncome[] = [
    { id: 'o1', date: addDays(today, -40), who: 'me', type: 'Tax refund', source: 'CRA', amount: 1240 },
    { id: 'o2', date: addDays(today, -75), who: 'wife', type: 'Side income', source: 'Freelance logo project', amount: 650 },
    { id: 'o3', date: addDays(today, -20), who: 'me', type: 'Interest', source: 'Savings account', amount: 14.32 },
  ]

  paycheques.sort((a, b) => b.payDate.localeCompare(a.payDate))
  return {
    paycheques, other, templates: tpls,
    settings: {
      earningCategories: ['Regular pay', 'Overtime', 'Bonus', 'Vacation pay'],
      otherIncomeTypes: ['Bonus', 'Side income', 'Interest', 'Tax refund', 'Government benefit', 'Other'],
      deductionGroups: ['Income Tax', 'CPP', 'EI', 'Benefits', 'Pension', 'Other'],
      cppMax: CPP_MAX, eiMax: EI_MAX, accounts: ['Debit', 'Cash'],
    },
  }
}
