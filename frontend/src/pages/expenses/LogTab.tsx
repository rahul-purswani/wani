import { Check, Pencil, Search, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addExpense, deleteExpense, restoreExpense, setStatus, updateExpense } from '@/api/expenses'
import type { Expense, ExpenseData } from '@/api/types'
import { Block } from '@/components/ui/Block'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { Cat, Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { inputClass } from '@/components/ui/Field'
import { Person } from '@/components/ui/Person'
import { SidePanel } from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import { formatDate, formatMoney } from '@/lib/format'
import { todayISO } from '@/lib/dates'
import { sum } from '@/lib/expenseStats'
import { cn } from '@/lib/utils'
import { ExpenseForm } from './ExpenseForm'
import { MoneyCell } from './MoneyCell'

const PAGE = 40

export function LogTab({ data }: { data: ExpenseData }) {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [showToday, setShowToday] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)

  const who = params.get('who') ?? 'all'
  const drill = (['cat', 'sub', 'merchant'] as const).flatMap((k) => (params.get(k) ? [[k, params.get(k)!] as const] : []))
  const clearDrill = () => setParams((p) => { const n = new URLSearchParams(p); ['cat', 'sub', 'merchant'].forEach((k) => n.delete(k)); return n }, { replace: true })

  const live = data.expenses.filter((e) => !e.deleted)
  const pending = live.filter((e) => e.status === 'pending' && (who === 'all' || e.who === who))

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return live.filter((e) =>
      (who === 'all' || e.who === who) &&
      (!params.get('cat') || e.category === params.get('cat')) &&
      (!params.get('sub') || e.subcategory === params.get('sub')) &&
      (!params.get('merchant') || e.merchant === params.get('merchant')) &&
      (!needle || [e.merchant, e.category, e.subcategory, e.note ?? '', e.account ?? ''].some((s) => s.toLowerCase().includes(needle))),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.expenses, who, q, params])

  const label = (e: Expense) => `${e.merchant}, ${formatMoney(e.amountCad)}`

  const onDelete = async (e: Expense) => {
    await deleteExpense(e.id)
    toast({ message: `Deleted ${label(e)}`, onUndo: () => restoreExpense(e.id) })
  }
  const onConfirm = async (e: Expense) => {
    await setStatus([e.id], 'confirmed')
    toast({ message: `Confirmed ${label(e)}`, onUndo: () => setStatus([e.id], 'pending') })
  }
  const confirmAll = async () => {
    const ids = pending.map((e) => e.id)
    await setStatus(ids, 'confirmed')
    toast({ message: `Confirmed ${ids.length} fixed expense${ids.length === 1 ? '' : 's'}`, onUndo: () => setStatus(ids, 'pending') })
  }

  const visible = rows.slice(0, shown)
  const total = sum(rows.filter((e) => e.status === 'confirmed'))

  return (
    <div>
      {pending.length > 0 && (
        <div className="mb-8">
          <Banner
            status="warn"
            action={<Button size="sm" onClick={confirmAll}>Confirm all {pending.length}</Button>}
          >
            <p className="font-semibold">{pending.length} fixed expense{pending.length === 1 ? ' is' : 's are'} waiting for you</p>
            <p className="text-ink-2">They don't count in the totals until you confirm them. Change the amount first if a bill was different.</p>
          </Banner>
        </div>
      )}

      <Block title="Add an expense" id="add">
        <div className="max-w-[640px]">
          <ExpenseForm
            data={data} submitLabel="Add expense" keepOpen
            onSubmit={async (e) => {
              const created = await addExpense(e)
              toast({
                message: `${created.type === 'refund' ? 'Refund' : 'Expense'} added: ${created.merchant}, ${formatMoney(created.amountCad)}`,
                onUndo: () => deleteExpense(created.id),
              })
            }}
          />
        </div>
      </Block>

      <Block
        title="Entries" id="entries"
        aside={<span className="text-[13px] text-ink-3">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}</span>}
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={15} strokeWidth={1.8} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden />
            <input
              type="search" aria-label="Search entries" placeholder="Search merchant, category or note"
              value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE) }}
              className={cn(inputClass, 'w-[280px] py-1.5 pl-8 text-[13.5px]')}
            />
          </div>
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
            <input type="checkbox" checked={showToday} onChange={(e) => setShowToday(e.target.checked)} className="size-4 accent-[var(--role)]" />
            Show Today in CAD
          </label>
        </div>
        {drill.length > 0 && (
          <div className="mb-3 flex items-center gap-2 text-[13px]">
            <span className="text-ink-2">Showing</span>
            {drill.map(([k, v]) => <Chip key={k} pressed>{v}</Chip>)}
            <button onClick={clearDrill} className="inline-flex cursor-pointer items-center gap-1 text-ink-2 underline underline-offset-2 hover:text-ink">
              <X size={13} aria-hidden /> Clear filter
            </button>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState
            title={live.length === 0 ? 'No expenses logged yet' : 'Nothing matches'}
            body={live.length === 0 ? 'Add the first one above to see your spending.' : 'Try a different search, or clear the filter.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
              <thead>
                <tr className="text-left text-[12.5px] font-medium text-ink-3">
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Where</th>
                  <th className="py-2 font-medium">Category</th>
                  <th className="py-2 font-medium">Who</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                  <th className="py-2 pl-4 font-medium">Status</th>
                  <th className="w-[96px]" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {visible.map((e) => (
                  <tr
                    key={e.id}
                    className={cn('group h-[var(--row)] border-t border-line align-middle hover:bg-hover', e.status === 'pending' && 'bg-[color-mix(in_srgb,var(--role)_6%,transparent)]')}
                  >
                    <td className="whitespace-nowrap py-1 tabular-nums">{formatDate(e.date)}</td>
                    <td className="py-1">
                      <span className="font-medium">{e.merchant}</span>
                      {e.type === 'refund' && <Cat className="ml-2">Refund</Cat>}
                      {e.note && <span className="block text-[12px] text-ink-3">{e.note}</span>}
                    </td>
                    <td className="py-1">
                      <Cat>{e.subcategory}</Cat> <span className="ml-1 text-[12.5px] text-ink-3">{e.category}</span>
                    </td>
                    <td className="py-1"><Person id={e.who} showName={false} /></td>
                    <td className="py-1"><MoneyCell e={e} showToday={showToday} todayRate={data.settings.latestRates[e.currency]} /></td>
                    <td className="py-1 pl-4">
                      {e.status === 'pending' ? (
                        <Button size="sm" onClick={() => onConfirm(e)} aria-label={`Confirm ${label(e)}`}>Confirm</Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[13px] text-ink-2"><Check size={14} strokeWidth={2} className="text-good" aria-hidden />Done</span>
                      )}
                    </td>
                    <td className="py-1 text-right">
                      <span className="inline-flex gap-0.5 opacity-0 transition-opacity duration-100 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                        <button onClick={() => setEditing(e)} aria-label={`Edit ${label(e)}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-ink">
                          <Pencil size={15} strokeWidth={1.8} />
                        </button>
                        <button onClick={() => onDelete(e)} aria-label={`Delete ${label(e)}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-bad">
                          <Trash2 size={15} strokeWidth={1.8} />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line-strong font-semibold">
                  <td className="py-2" colSpan={4}>Total (confirmed)</td>
                  <td className="py-2 text-right tabular-nums">{formatMoney(total)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {rows.length > shown && (
          <div className="mt-3"><Button variant="ghost" size="sm" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</Button></div>
        )}
      </Block>

      <PlannedBlock data={data} />
      <FixedBlock data={data} />

      <SidePanel open={!!editing} onClose={() => setEditing(null)} title="Edit entry">
        {editing && (
          <ExpenseForm
            key={editing.id} data={data} initial={editing} submitLabel="Save changes"
            onSubmit={async (next) => {
              const before = editing
              await updateExpense(before.id, next)
              setEditing(null)
              toast({ message: `Saved changes to ${next.merchant}`, onUndo: () => updateExpense(before.id, before) })
            }}
          />
        )}
      </SidePanel>
    </div>
  )
}

function PlannedBlock({ data }: { data: ExpenseData }) {
  const today = todayISO()
  return (
    <Block title="Planned expenses" id="planned" aside={<span className="text-[13px] text-ink-3">Plans never count as spending</span>}>
      {data.planned.length === 0 ? (
        <EmptyState title="No big expenses planned" body="Plans for a vacation, a car or Black Friday will show here, with the real cost beside the estimate." />
      ) : (
        <table className="w-full border-collapse text-[13.5px]">
          <thead>
            <tr className="text-left text-[12.5px] font-medium text-ink-3">
              <th className="py-2 font-medium">Plan</th><th className="py-2 font-medium">Target</th>
              <th className="py-2 text-right font-medium">Estimate</th><th className="py-2 text-right font-medium">Actual so far</th><th className="py-2 pl-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.planned.map((p) => {
              const actual = sum(data.expenses.filter((e) => !e.deleted && e.status === 'confirmed' && e.planId === p.id))
              const overdue = p.status === 'planned' && p.targetDate < today
              return (
                <tr key={p.id} className="h-[var(--row)] border-t border-line">
                  <td className="py-1 font-medium">{p.name}{p.setAsidePerMonth ? <span className="block text-[12px] font-normal text-ink-3">Set aside {formatMoney(p.setAsidePerMonth, { decimals: 0 })} a month</span> : null}</td>
                  <td className="py-1 tabular-nums">{formatDate(p.targetDate)}</td>
                  <td className="py-1 text-right tabular-nums">{formatMoney(p.estimate)}</td>
                  <td className="py-1 text-right tabular-nums">{actual ? formatMoney(actual) : '—'}</td>
                  <td className="py-1 pl-4 capitalize">{overdue ? <span className="text-warn">Date has passed. Did it happen?</span> : p.status}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Block>
  )
}

function FixedBlock({ data }: { data: ExpenseData }) {
  return (
    <Block title="Fixed expenses" id="fixed" aside={<span className="text-[13px] text-ink-3">Added as pending each time they fall due</span>}>
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr className="text-left text-[12.5px] font-medium text-ink-3">
            <th className="py-2 font-medium">Name</th><th className="py-2 font-medium">Repeats</th>
            <th className="py-2 font-medium">Who</th><th className="py-2 text-right font-medium">Usual amount</th>
          </tr>
        </thead>
        <tbody>
          {data.fixedRules.map((f) => (
            <tr key={f.id} className="h-[var(--row)] border-t border-line">
              <td className="py-1 font-medium">{f.name}</td>
              <td className="py-1">{f.schedule === 'monthly' ? `Monthly, day ${f.day}` : 'Weekly'}</td>
              <td className="py-1"><Person id={f.who} showName={false} /></td>
              <td className="py-1 text-right tabular-nums">{formatMoney(f.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Block>
  )
}
