import { Clock, Receipt, CalendarClock } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useExpenseData } from '@/api/expenses'
import { PageFrame } from '@/app/PageFrame'
import { Chip } from '@/components/ui/Chip'
import { Person } from '@/components/ui/Person'
import { Tile } from '@/components/ui/Tile'
import { AREAS } from '@/lib/areas'
import { monthKey, todayISO } from '@/lib/dates'
import { budgetRows, counted, sum, type WhoFilter } from '@/lib/expenseStats'
import { formatMoney, formatPace, formatPercent } from '@/lib/format'
import { usePeople } from '@/lib/people'
import { AnalyzeTab } from './AnalyzeTab'
import { LogTab } from './LogTab'

export default function ExpensesPage() {
  const data = useExpenseData()
  const people = usePeople()
  const [params, setParams] = useSearchParams()
  const who = (params.get('who') ?? 'all') as WhoFilter
  const today = todayISO()
  const hue = AREAS.expenses.hue

  const month = monthKey(today)
  const spentMonth = sum(counted(data, who).filter((e) => monthKey(e.date) === month))
  const budget = budgetRows(data, today, who)
  const budgetTotal = Object.values(data.settings.budget).reduce((a, b) => a + b, 0)
  const over = budget.rows.filter((r) => r.status === 'over').length
  const close = budget.rows.filter((r) => r.status === 'ahead').length
  const planned = data.planned.filter((p) => p.status === 'planned' && p.targetDate >= today)
  const plannedSum = planned.reduce((a, p) => a + p.estimate, 0)
  const pending = data.expenses.filter((e) => !e.deleted && e.status === 'pending' && (who === 'all' || e.who === who)).length

  const left = budgetTotal - spentMonth
  const says = (
    <>
      You've spent <b>{formatMoney(spentMonth, { decimals: 0 })}</b> this month
      {who === 'all' && <>, {left >= 0 ? `${formatMoney(left, { decimals: 0 })} under` : `${formatMoney(-left, { decimals: 0 })} over`} the budget</>}, with {formatPercent(budget.pace)} of the month gone.
      {pending > 0 && <> {pending} fixed expense{pending === 1 ? ' is' : 's are'} still waiting to be confirmed.</>}
    </>
  )

  const setWho = (w: WhoFilter) => setParams((p) => { const n = new URLSearchParams(p); if (w === 'all') n.delete('who'); else n.set('who', w); return n }, { replace: true })

  return (
    <PageFrame
      area="expenses"
      sentence="What we spent, by category, against the budget we set."
      tiles={
        <>
          <Tile to="/expenses?tab=log" icon={Receipt} hue={hue} label="Spent this month" value={formatMoney(spentMonth, { decimals: 0 })}
            note={who === 'all' ? (left >= 0 ? `${formatMoney(left, { decimals: 0 })} left in budget` : `${formatMoney(-left, { decimals: 0 })} over budget`) : 'For this person'} />
          <Tile to="/expenses?tab=analyze" icon={Clock} hue={hue} label="Budget status"
            value={over || close ? [over && `${over} over`, close && `${close} close`].filter(Boolean).join(', ') : 'All on track'}
            note={`${formatPace(budget.day, budget.days)}, ${formatPercent(budget.pace)} of the month gone`} />
          <Tile to="/expenses?tab=log" icon={CalendarClock} hue={hue} label="Planned ahead" value={formatMoney(plannedSum, { decimals: 0 })}
            note={`${planned.length} big expense${planned.length === 1 ? '' : 's'} coming up`} />
        </>
      }
      says={says}
    >
      {(tab) => (
        <>
          <div role="group" aria-label="Whose spending" className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-ink-2">Show</span>
            <Chip pressed={who === 'all'} onClick={() => setWho('all')}>Everyone</Chip>
            {people.map((p) => (
              <Chip key={p.id} pressed={who === p.id} onClick={() => setWho(p.id)}><Person id={p.id} /></Chip>
            ))}
          </div>
          {tab === 'log' ? <LogTab data={data} /> : <AnalyzeTab data={data} />}
        </>
      )}
    </PageFrame>
  )
}
