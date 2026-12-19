import { useState } from 'react'
import { setBudget, useExpenseData } from '@/api/expenses'
import { useIncomeData } from '@/api/income'
import { Block } from '@/components/ui/Block'
import { useToast } from '@/components/ui/Toast'
import { inputClass } from '@/components/ui/Field'
import { expectedMonthlyNet } from '@/lib/incomeStats'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Monthly budget per subcategory. Saves as you leave each field, with a toast and Undo (Settings pattern, 10.4). */
export function BudgetBlock() {
  const exp = useExpenseData()
  const inc = useIncomeData()
  const toast = useToast()
  const budget = exp.settings.budget
  const total = Object.values(budget).reduce((a, b) => a + b, 0)
  const expected = expectedMonthlyNet(inc)
  const unassigned = expected - total
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const commit = async (name: string) => {
    const raw = drafts[name]
    if (raw === undefined) return
    const next = Number(raw.replace(/,/g, ''))
    setDrafts((d) => { const { [name]: _gone, ...rest } = d; return rest })
    if (!Number.isFinite(next) || next < 0 || next === budget[name]) return
    const prev = budget[name]
    await setBudget(name, next)
    toast({ message: `Saved ${name} budget, ${formatMoney(next, { decimals: 0 })} a month`, onUndo: () => setBudget(name, prev) })
  }

  return (
    <Block title="Monthly budget" id="budget" aside={<span className="text-[13px] text-ink-3">Spending is tracked on the Expenses page</span>}>
      <p className="mb-3 max-w-[80ch] text-[15px]">
        We expect about <b>{formatMoney(expected, { decimals: 0 })}</b> take-home a month. We have budgeted <b>{formatMoney(total, { decimals: 0 })}</b>
        {unassigned >= 0
          ? <>, which leaves <b>{formatMoney(unassigned, { decimals: 0 })}</b> not assigned to anything. That is fine, it is shown for information only.</>
          : <>, which is <b>{formatMoney(-unassigned, { decimals: 0 })}</b> more than we expect to earn.</>}
      </p>
      <div className="max-w-[560px]">
        {exp.settings.subcategories.map((s) => (
          <div key={s.name} className="grid grid-cols-[1fr_130px] items-center gap-3 border-t border-line py-1.5 first:border-t-0">
            <label htmlFor={`b-${s.name}`}>{s.name}</label>
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3">$</span>
              <input
                id={`b-${s.name}`} inputMode="decimal" autoComplete="off" className={cn(inputClass, 'py-1.5 pl-6 text-right tabular-nums')}
                value={drafts[s.name] ?? String(budget[s.name] ?? 0)}
                onChange={(e) => setDrafts((d) => ({ ...d, [s.name]: e.target.value }))}
                onBlur={() => commit(s.name)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12.5px] text-ink-3">One budget applies to every month for now. Copying last month forward, and savings and investment targets, come with the real data files.</p>
    </Block>
  )
}
