import { addDays, addMonths, todayISO, weekStart } from '@/lib/dates'
import type { Account, BalanceEntry, Move, SavingsData } from './savingsTypes'

const rnd = (n: number) => Math.round(n * 100) / 100

export function savingsSample(): SavingsData {
  const today = todayISO()
  const rates = { CAD: 1, USD: 1.38, INR: 0.0163 }
  const accounts: Account[] = [
    { id: 'a1', name: 'Everyday chequing', type: 'Checking', institution: 'RBC', owner: 'joint', currency: 'CAD', interestRate: 0.01, emergency: false },
    { id: 'a2', name: 'Emergency savings', type: 'High yield savings', institution: 'EQ Bank', owner: 'joint', currency: 'CAD', interestRate: 3.5, emergency: true },
    { id: 'a3', name: 'Doda TFSA', type: 'TFSA', institution: 'Wealthsimple', owner: 'me', currency: 'CAD', emergency: false },
    { id: 'a4', name: 'Koki FHSA', type: 'FHSA', institution: 'Wealthsimple', owner: 'wife', currency: 'CAD', emergency: false },
    { id: 'a5', name: 'Doda RRSP', type: 'RRSP', institution: 'Questrade', owner: 'me', currency: 'CAD', emergency: false },
    { id: 'a6', name: 'Koki savings', type: 'Savings', institution: 'TD', owner: 'wife', currency: 'CAD', interestRate: 1.5, emergency: true },
    { id: 'a7', name: 'India savings', type: 'Savings', institution: 'HDFC', owner: 'joint', currency: 'INR', interestRate: 3, emergency: false },
    { id: 'a9', name: 'Doda non-registered', type: 'Other', institution: 'Questrade', owner: 'me', currency: 'CAD', emergency: false },
    { id: 'a8', name: 'US dollar savings', type: 'High yield savings', institution: 'Ally', owner: 'me', currency: 'USD', interestRate: 4, emergency: false },
  ]
  const opening: Record<string, number> = { a1: 3800, a2: 15400, a3: 900, a4: 600, a5: 400, a6: 5900, a7: 480000, a8: 2800, a9: 350 }
  const entryRate: Record<string, number> = { a7: 0.0158, a8: 1.35 }
  const monthly = (acc: string) => accounts.find((a) => a.id === acc)!

  const weeks = 26
  const startWeek = addDays(weekStart(today), -7 * weeks)
  const moves: Move[] = []
  let n = 1
  const move = (m: Omit<Move, 'id' | 'rate'> & { rate?: number }) => {
    const acc = monthly(m.accountId)
    moves.push({ id: `m${n++}`, rate: m.rate ?? (acc.currency === 'CAD' ? 1 : entryRate[acc.id] ?? rates[acc.currency]), ...m })
  }
  // Monthly rhythm: transfers from chequing, a deposit, interest, one withdrawal and a tax refund
  for (let m = 6; m >= 0; m--) {
    const first = addMonths(today.slice(0, 8) + '01', -m)
    const mid = first.slice(0, 8) + '15'
    const last = addDays(addMonths(first, 1), -1)
    if (first <= today) {
      move({ date: first, type: 'transfer', accountId: 'a1', toAccountId: 'a2', amount: 400 })
      move({ date: first, type: 'transfer', accountId: 'a1', toAccountId: 'a6', amount: 200 })
    }
    if (mid <= today) move({ date: mid, type: 'deposit', accountId: 'a5', amount: 300, note: 'RRSP contribution' })
    if (last <= today && m > 0) {
      for (const a of accounts) if (a.interestRate && a.type !== 'Checking' && a.id !== 'a7') {
        const ratio = a.interestRate / 100 / 12
        move({ date: last, type: 'interest', accountId: a.id, amount: rnd((opening[a.id] + 1000) * ratio) })
      }
      move({ date: last, type: 'interest', accountId: 'a7', amount: 1200 })
    }
  }
  move({ date: addDays(today, -52), type: 'withdrawal', accountId: 'a2', amount: 600, note: 'Car repair' })
  move({ date: addDays(today, -40), type: 'deposit', accountId: 'a2', amount: 1240, note: 'Tax refund' })

  // Weekly balances, built from the moves so "expected" lines up with what was entered
  const balances: BalanceEntry[] = []
  const run: Record<string, number> = { ...opening }
  let b = 1
  for (let w = 0; w <= weeks; w++) {
    const wkStart = addDays(startWeek, 7 * w)
    const wkEnd = addDays(wkStart, 6)
    for (const acc of accounts) {
      for (const m of moves.filter((x) => x.date >= wkStart && x.date <= wkEnd)) {
        if (m.type === 'transfer') {
          if (m.accountId === acc.id) run[acc.id] -= m.amount
          if (m.toAccountId === acc.id) run[acc.id] += m.amount
        } else if (m.accountId === acc.id) run[acc.id] += m.type === 'withdrawal' ? -m.amount : m.amount
      }
      if (acc.type === 'Checking') run[acc.id] = 3800 + Math.round(Math.sin(w / 2) * 900 + w * 12) // fed by pay and spending, only entered
      const date = wkEnd > today ? today : wkEnd
      if (acc.id === 'a7' && w > weeks - 5) continue // India savings has not been updated for a few weeks
      balances.push({ id: `b${b++}`, accountId: acc.id, date, balance: rnd(run[acc.id]), rate: acc.currency === 'CAD' ? 1 : entryRate[acc.id] ?? rates[acc.currency] })
    }
  }
  // A missed entry: Koki savings shows $45 less than expected
  const lastKoki = balances.filter((x) => x.accountId === 'a6').at(-1)!
  lastKoki.balance = rnd(lastKoki.balance - 45)

  return {
    accounts, balances, moves, latestRates: rates,
    // Placeholder until the Investments page exists: the invested part of each account in CAD today
    investedCad: {},
    settings: {
      accountTypes: ['Checking', 'Savings', 'High yield savings', 'TFSA', 'FHSA', 'RRSP', 'Other'],
      emergencyGoalMonths: 6, monthlySavingsTarget: 1500,
    },
  }
}
