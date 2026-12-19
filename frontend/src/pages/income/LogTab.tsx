import { Check, ChevronDown, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addOther, addPaycheque, deleteOther, deletePaycheque, restoreOther, restorePaycheque,
  saveTemplate, setPaychequeStatus, updateOther, updatePaycheque,
} from '@/api/income'
import type { IncomeData, OtherIncome, Paycheque } from '@/api/incomeTypes'
import { Banner } from '@/components/ui/Banner'
import { Block } from '@/components/ui/Block'
import { Button } from '@/components/ui/Button'
import { Cat } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Person } from '@/components/ui/Person'
import { Segmented } from '@/components/ui/Segmented'
import { SidePanel } from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import { formatDate, formatMoney } from '@/lib/format'
import { deductionsTotal, gross } from '@/lib/incomeStats'
import { SCHEDULE_LABEL } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { BudgetBlock } from './BudgetBlock'
import { OtherIncomeForm } from './OtherIncomeForm'
import { PaychequeForm } from './PaychequeForm'

type Row = { kind: 'pay'; date: string; p: Paycheque } | { kind: 'other'; date: string; o: OtherIncome }
const PAGE = 30

export function LogTab({ data }: { data: IncomeData }) {
  const toast = useToast()
  const [params] = useSearchParams()
  const who = params.get('who') ?? 'all'
  const [mode, setMode] = useState<'pay' | 'other'>('pay')
  const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)
  const [editing, setEditing] = useState<Row | null>(null)

  const pending = data.paycheques.filter((p) => !p.deleted && p.status === 'pending' && (who === 'all' || p.who === who))
  const rows: Row[] = [
    ...data.paycheques.filter((p) => !p.deleted && (who === 'all' || p.who === who)).map((p): Row => ({ kind: 'pay', date: p.payDate, p })),
    ...data.other.filter((o) => !o.deleted && (who === 'all' || o.who === who)).map((o): Row => ({ kind: 'other', date: o.date, o })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  const payLabel = (p: Paycheque) => `${p.employer} paycheque, ${formatMoney(p.net)}`

  const confirmOne = async (p: Paycheque) => {
    await setPaychequeStatus([p.id], 'confirmed')
    toast({ message: `Confirmed ${payLabel(p)}`, onUndo: () => setPaychequeStatus([p.id], 'pending') })
  }
  const confirmAll = async () => {
    const ids = pending.map((p) => p.id)
    await setPaychequeStatus(ids, 'confirmed')
    toast({ message: `Confirmed ${ids.length} paycheque${ids.length === 1 ? '' : 's'}`, onUndo: () => setPaychequeStatus(ids, 'pending') })
  }
  const removePay = async (p: Paycheque) => {
    await deletePaycheque(p.id)
    toast({ message: `Deleted ${payLabel(p)}`, onUndo: () => restorePaycheque(p.id) })
  }
  const removeOther = async (o: OtherIncome) => {
    await deleteOther(o.id)
    toast({ message: `Deleted ${o.type}, ${formatMoney(o.amount)}`, onUndo: () => restoreOther(o.id) })
  }

  /** When a pending paycheque is edited the person can offer its amounts to the template. */
  const templateFrom = (p: { who: Paycheque['who']; earnings: Paycheque['earnings']; deductions: Paycheque['deductions']; employer: string; account?: string }) => {
    const t = data.templates.find((x) => x.who === p.who)!
    return { ...t, employer: p.employer, earnings: p.earnings, deductions: p.deductions, account: p.account }
  }

  return (
    <div>
      {pending.length > 0 && (
        <div className="mb-8">
          <Banner status="warn" action={<Button size="sm" onClick={confirmAll}>Confirm all {pending.length}</Button>}>
            <p className="font-semibold">{pending.length} paycheque{pending.length === 1 ? ' is' : 's are'} waiting for you</p>
            <p className="text-ink-2">They were filled in from the template and don't count in the totals until you confirm them. Edit one first if the stub was different.</p>
          </Banner>
        </div>
      )}

      <Block
        title={mode === 'pay' ? 'Add a paycheque' : 'Add other income'} id="add"
        aside={<Segmented<'pay' | 'other'> label="What to add" value={mode} onChange={setMode} options={[{ value: 'pay', label: 'Paycheque' }, { value: 'other', label: 'Other income' }]} />}
      >
        <div className="max-w-[680px]">
          {mode === 'pay' ? (
            <PaychequeForm
              data={data} submitLabel="Add paycheque" keepOpen
              onSubmit={async (p) => {
                const created = await addPaycheque(p)
                toast({ message: `Paycheque added: ${created.employer}, ${formatMoney(created.net)}`, onUndo: () => deletePaycheque(created.id) })
              }}
            />
          ) : (
            <OtherIncomeForm
              data={data} submitLabel="Add income" keepOpen
              onSubmit={async (o) => {
                const created = await addOther(o)
                toast({ message: `Income added: ${created.type}, ${formatMoney(created.amount)}`, onUndo: () => deleteOther(created.id) })
              }}
            />
          )}
        </div>
      </Block>

      <Block title="Entries" id="entries" aside={<span className="text-[13px] text-ink-3">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}</span>}>
        {rows.length === 0 ? (
          <EmptyState title="No income logged yet" body="Add the first paycheque above to see where the money goes." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-[13.5px]">
              <thead>
                <tr className="text-left text-[12.5px] font-medium text-ink-3">
                  <th className="w-8" aria-label="Details" />
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">What</th>
                  <th className="py-2 font-medium">Who</th>
                  <th className="py-2 text-right font-medium">Gross</th>
                  <th className="py-2 text-right font-medium">Deductions</th>
                  <th className="py-2 text-right font-medium">Received</th>
                  <th className="py-2 pl-4 font-medium">Status</th>
                  <th className="w-[96px]" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, shown).map((r) => {
                  const id = r.kind === 'pay' ? r.p.id : r.o.id
                  const expanded = open === id
                  const isPending = r.kind === 'pay' && r.p.status === 'pending'
                  return (
                    <Fragment key={id}>
                      <tr className={cn('group h-[var(--row)] border-t border-line align-middle hover:bg-hover', isPending && 'bg-[color-mix(in_srgb,var(--role)_6%,transparent)]')}>
                        <td>
                          {r.kind === 'pay' && (
                            <button aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} lines of ${payLabel(r.p)}`} onClick={() => setOpen(expanded ? null : id)} className="grid size-7 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2">
                              {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-1 tabular-nums">{formatDate(r.date)}</td>
                        <td className="py-1">
                          {r.kind === 'pay'
                            ? <><span className="font-medium">{r.p.employer}</span> <Cat className="ml-1">Paycheque</Cat></>
                            : <><span className="font-medium">{r.o.source}</span> <Cat className="ml-1">{r.o.type}</Cat>{r.o.note && <span className="block text-[12px] text-ink-3">{r.o.note}</span>}</>}
                        </td>
                        <td className="py-1"><Person id={r.kind === 'pay' ? r.p.who : r.o.who} showName={false} /></td>
                        <td className="py-1 text-right tabular-nums">{r.kind === 'pay' ? formatMoney(gross(r.p)) : formatMoney(r.o.amount)}</td>
                        <td className="py-1 text-right tabular-nums text-ink-2">{r.kind === 'pay' ? formatMoney(deductionsTotal(r.p)) : '—'}</td>
                        <td className="py-1 text-right font-medium tabular-nums">{r.kind === 'pay' ? formatMoney(r.p.net) : formatMoney(r.o.amount)}</td>
                        <td className="py-1 pl-4">
                          {isPending && r.kind === 'pay'
                            ? <Button size="sm" onClick={() => confirmOne(r.p)} aria-label={`Confirm ${payLabel(r.p)}`}>Confirm</Button>
                            : <span className="inline-flex items-center gap-1 text-[13px] text-ink-2"><Check size={14} strokeWidth={2} className="text-good" aria-hidden />Done</span>}
                        </td>
                        <td className="py-1 text-right">
                          <span className="inline-flex gap-0.5 opacity-0 transition-opacity duration-100 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                            <button onClick={() => setEditing(r)} aria-label={`Edit ${r.kind === 'pay' ? payLabel(r.p) : `${r.o.type}, ${formatMoney(r.o.amount)}`}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-ink"><Pencil size={15} strokeWidth={1.8} /></button>
                            <button onClick={() => (r.kind === 'pay' ? removePay(r.p) : removeOther(r.o))} aria-label={`Delete ${r.kind === 'pay' ? payLabel(r.p) : `${r.o.type}, ${formatMoney(r.o.amount)}`}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-bad"><Trash2 size={15} strokeWidth={1.8} /></button>
                          </span>
                        </td>
                      </tr>
                      {expanded && r.kind === 'pay' && (
                        <tr className="border-t border-line bg-panel-2">
                          <td />
                          <td colSpan={8} className="py-3 pr-4">
                            <div className="grid grid-cols-2 gap-8 max-[780px]:grid-cols-1">
                              <LineList title="Earnings" lines={r.p.earnings.map((l) => [l.category, l.amount])} total={gross(r.p)} />
                              <LineList title="Deductions" lines={r.p.deductions.map((l) => [`${l.label} (${l.group})`, l.amount])} total={deductionsTotal(r.p)} />
                            </div>
                            <p className="mt-2 text-[12.5px] text-ink-3">Pay period {formatDate(r.p.periodStart)} to {formatDate(r.p.periodEnd)}{r.p.account ? `, paid into ${r.p.account}` : ''}</p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > shown && <div className="mt-3"><Button variant="ghost" size="sm" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</Button></div>}
      </Block>

      <Block title="Pay templates" id="templates" aside={<span className="text-[13px] text-ink-3">Used to fill in pending paycheques</span>}>
        <table className="w-full border-collapse text-[13.5px]">
          <thead>
            <tr className="text-left text-[12.5px] font-medium text-ink-3">
              <th className="py-2 font-medium">Who</th><th className="py-2 font-medium">Employer</th><th className="py-2 font-medium">Pay schedule</th>
              <th className="py-2 text-right font-medium">Usual gross</th><th className="py-2 text-right font-medium">Usual take-home</th>
            </tr>
          </thead>
          <tbody>
            {data.templates.map((t) => {
              const g = t.earnings.reduce((a, l) => a + l.amount, 0)
              const d = t.deductions.reduce((a, l) => a + l.amount, 0)
              return (
                <tr key={t.who} className="h-[var(--row)] border-t border-line">
                  <td className="py-1"><Person id={t.who} /></td><td className="py-1">{t.employer}</td><td className="py-1">{SCHEDULE_LABEL[t.schedule]}</td>
                  <td className="py-1 text-right tabular-nums">{formatMoney(g)}</td><td className="py-1 text-right tabular-nums">{formatMoney(g - d)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[12.5px] text-ink-3">To update a template, edit a pending paycheque and tick "Use these amounts for next time".</p>
      </Block>

      <BudgetBlock />

      <SidePanel open={!!editing} onClose={() => setEditing(null)} title={editing?.kind === 'pay' ? 'Edit paycheque' : 'Edit income'}>
        {editing?.kind === 'pay' && (
          <PaychequeForm
            key={editing.p.id} data={data} initial={editing.p} submitLabel="Save changes"
            onSubmit={async (next, { updateTemplate }) => {
              const before = editing.p
              await updatePaycheque(before.id, next)
              if (updateTemplate) await saveTemplate(templateFrom(next))
              setEditing(null)
              toast({ message: `Saved changes to ${next.employer} paycheque`, onUndo: () => updatePaycheque(before.id, before) })
            }}
          />
        )}
        {editing?.kind === 'other' && (
          <OtherIncomeForm
            key={editing.o.id} data={data} initial={editing.o} submitLabel="Save changes"
            onSubmit={async (next) => {
              const before = editing.o
              await updateOther(before.id, next)
              setEditing(null)
              toast({ message: `Saved changes to ${next.type}`, onUndo: () => updateOther(before.id, before) })
            }}
          />
        )}
      </SidePanel>
    </div>
  )
}

function LineList({ title, lines, total }: { title: string; lines: [string, number][]; total: number }) {
  return (
    <div>
      <h3 className="mb-1 text-[13px] font-semibold">{title}</h3>
      {lines.map(([l, a], i) => <p key={i} className="flex justify-between py-0.5 tabular-nums"><span>{l}</span><span>{formatMoney(a)}</span></p>)}
      <p className="mt-1 flex justify-between border-t border-line-strong pt-1 font-semibold tabular-nums"><span>Total</span><span>{formatMoney(total)}</span></p>
    </div>
  )
}
