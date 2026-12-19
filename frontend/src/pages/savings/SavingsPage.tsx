import { PiggyBank, Shield, Percent } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useExpenseData } from '@/api/expenses'
import { useIncomeData } from '@/api/income'
import { useSavingsData } from '@/api/savings'
import { PageFrame } from '@/app/PageFrame'
import { Chip } from '@/components/ui/Chip'
import { Person } from '@/components/ui/Person'
import { Tile } from '@/components/ui/Tile'
import { AREAS } from '@/lib/areas'
import { monthKey, todayISO } from '@/lib/dates'
import { counted, sum as sumExpenses, within } from '@/lib/expenseStats'
import { formatMoney, formatPercent } from '@/lib/format'
import { countedOther, countedPay, otherWithin, payWithin, totals } from '@/lib/incomeStats'
import { spanDays, spanFor } from '@/lib/ranges'
import { accountRows, contributions, groupOf } from '@/lib/savingsStats'
import { AnalyzeTab } from './AnalyzeTab'
import { OWNER_TO_PERSON } from './Forms'
import { LogTab } from './LogTab'

export default function SavingsPage() {
  const data = useSavingsData()
  const exp = useExpenseData()
  const income = useIncomeData()
  const [params, setParams] = useSearchParams()
  const who = params.get('who')
  const today = todayISO()
  const hue = AREAS.savings.hue

  const rows = accountRows(data, today).filter((r) => !who || OWNER_TO_PERSON[r.acc.owner] === who)
  const ids = new Set(rows.map((r) => r.acc.id))
  const mine = { ...data, moves: data.moves.filter((m) => !m.deleted && (ids.has(m.accountId) || (m.toAccountId && ids.has(m.toAccountId)))) }

  // Savings balance: savings accounts plus the cash part of registered accounts (chequing is cash, not savings)
  const balance = rows.filter((r) => ['Savings', 'Registered', 'Other'].includes(groupOf(r.acc))).reduce((a, r) => a + r.cashCad, 0)
  const thisMonth = contributions(mine, { start: `${monthKey(today)}-01`, end: today })

  const span3 = spanFor('3m', today)
  const earner = who === 'me' || who === 'wife' ? who : 'all'
  const inc = totals(payWithin(countedPay(income, earner), span3), otherWithin(countedOther(income, earner), span3))
  const added3 = contributions(mine, span3)
  const rate = inc.net + inc.other > 0 ? added3 / (inc.net + inc.other) : null

  const spendPerMonth = sumExpenses(within(counted(exp), span3)) / (spanDays(span3) / 30.4375)
  const emergency = rows.filter((r) => r.acc.emergency).reduce((a, r) => a + r.cashCad, 0)
  const months = spendPerMonth > 0 ? emergency / spendPerMonth : 0
  const goal = data.settings.emergencyGoalMonths

  const stale = rows.filter((r) => r.staleDays !== null && r.staleDays > 21 && r.acc.type !== 'Checking').length
  const says = (
    <>
      We hold <b>{formatMoney(balance, { decimals: 0 })}</b> in savings. {thisMonth !== 0 && <>This month we have added {formatMoney(thisMonth, { decimals: 0 })}.</>}
      {stale > 0 && <> {stale} account{stale === 1 ? ' has' : 's have'} not had a balance entered for a few weeks.</>}
    </>
  )
  const setWho = (w: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (w) n.set('who', w); else n.delete('who'); n.delete('acct'); return n }, { replace: true })

  return (
    <PageFrame
      area="savings"
      sentence="Where our money sits, and how it is split between cash, savings and investments."
      tiles={
        <>
          <Tile to="/savings?tab=analyze" icon={PiggyBank} hue={hue} label="Savings balance" value={formatMoney(balance, { decimals: 0 })}
            note={thisMonth ? `${formatMoney(thisMonth, { decimals: 0, signed: true })} this month` : 'Nothing added this month'} />
          <Tile to="/savings?tab=analyze" icon={Percent} hue={hue} label="Savings rate" value={rate === null ? '—' : formatPercent(rate)}
            note={`Last 3 months. Plan: ${formatMoney(data.settings.monthlySavingsTarget, { decimals: 0 })} a month`} />
          <Tile to="/savings?tab=analyze" icon={Shield} hue={hue} label="Emergency fund" value={`${months.toFixed(1)} months`} note={`Goal: ${goal} months`} />
        </>
      }
      says={says}
    >
      {(tab) => (
        <>
          <div role="group" aria-label="Whose accounts" className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-ink-2">Show</span>
            <Chip pressed={!who} onClick={() => setWho(null)}>Everyone</Chip>
            {(['me', 'wife', 'shared'] as const).map((id) => <Chip key={id} pressed={who === id} onClick={() => setWho(id)}><Person id={id} /></Chip>)}
          </div>
          {tab === 'log' ? <LogTab data={data} /> : <AnalyzeTab data={data} />}
        </>
      )}
    </PageFrame>
  )
}

