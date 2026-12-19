import { AlertTriangle, Check, Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIncomeData } from '@/api/income'
import {
  addAccount, addBalance, addMove, deleteMove, restoreMove, saveSettings, updateAccount, updateBalance, updateMove,
} from '@/api/savings'
import type { Move, SavingsData } from '@/api/savingsTypes'
import { Block } from '@/components/ui/Block'
import { Button } from '@/components/ui/Button'
import { Cat } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { inputClass, TextField } from '@/components/ui/Field'
import { Person } from '@/components/ui/Person'
import { Segmented } from '@/components/ui/Segmented'
import { SidePanel } from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import { todayISO } from '@/lib/dates'
import { formatDate, formatMoney } from '@/lib/format'
import { countedPay } from '@/lib/incomeStats'
import { accountRows, expectedOn, live } from '@/lib/savingsStats'
import { cn } from '@/lib/utils'
import { AccountForm, MoveForm, OWNER_TO_PERSON } from './Forms'

const num = (s: string) => Number(s.replace(/,/g, ''))
const STALE_DAYS = 21
const MOVE_WORD: Record<Move['type'], string> = { deposit: 'Deposit', withdrawal: 'Withdrawal', transfer: 'Transfer', interest: 'Interest' }

export function LogTab({ data }: { data: SavingsData }) {
  const toast = useToast()
  const [params] = useSearchParams()
  const owner = params.get('who')
  const today = todayISO()
  const rows = useMemo(() => accountRows(data, today), [data, today])
  const mine = rows.filter((r) => !owner || OWNER_TO_PERSON[r.acc.owner] === owner)

  /* ---- Balances ---- */
  const [asOf, setAsOf] = useState(today)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [rates, setRates] = useState<Record<string, string>>({})
  const [balErr, setBalErr] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const entered = mine.filter((r) => (vals[r.acc.id] ?? '').trim() !== '')
  const diffFor = (id: string) => {
    const r = rows.find((x) => x.acc.id === id)!
    const v = vals[id]
    if (v === undefined || v.trim() === '' || !Number.isFinite(num(v))) return null
    const exp = expectedOn(data, r.acc, asOf)
    return exp ? { exp, diff: num(v) - exp.expected } : null
  }

  const saveBalances = async () => {
    const errs: Record<string, string> = {}
    for (const r of entered) {
      const v = num(vals[r.acc.id])
      if (!Number.isFinite(v) || v < 0) errs[r.acc.id] = 'Enter a balance of 0 or more'
      if (r.acc.currency !== 'CAD' && !(num(rates[r.acc.id] ?? String(data.latestRates[r.acc.currency])) > 0)) errs[r.acc.id] = 'Enter the exchange rate'
    }
    if (!asOf) { toast({ message: 'Pick the date these balances are for' }); return }
    setBalErr(errs)
    if (Object.keys(errs).length || entered.length === 0) return
    setSaving(true)
    const created = await Promise.all(entered.map((r) => addBalance({
      accountId: r.acc.id, date: asOf, balance: num(vals[r.acc.id]),
      rate: r.acc.currency === 'CAD' ? 1 : num(rates[r.acc.id] ?? String(data.latestRates[r.acc.currency])),
    })))
    setSaving(false)
    setVals({})
    toast({
      message: `Saved ${created.length} balance${created.length === 1 ? '' : 's'}`,
      onUndo: () => { created.forEach((c) => updateBalance(c.id, { deleted: true })) },
    })
  }

  /* ---- Money in and out ---- */
  const [movesShown, setMovesShown] = useState(15)
  const [editingMove, setEditingMove] = useState<Move | null>(null)
  const moves = live(data.moves).sort((a, b) => b.date.localeCompare(a.date))
  const nameOf = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? '—'

  const moveLabel = (m: Move) => `${MOVE_WORD[m.type].toLowerCase()} of ${formatMoney(m.amount, { currency: data.accounts.find((a) => a.id === m.accountId)?.currency })}`
  const removeMove = async (m: Move) => { await deleteMove(m.id); toast({ message: `Deleted ${moveLabel(m)}`, onUndo: () => restoreMove(m.id) }) }

  /* ---- Accounts ---- */
  const [accMode, setAccMode] = useState<'list' | 'add'>('list')
  const [editingAcc, setEditingAcc] = useState<string | null>(null)

  /* ---- CPP and EI, from paycheque deductions ---- */
  const income = useIncomeData()
  const year = today.slice(0, 4)
  const pay = countedPay(income)
  const paid = (group: string, thisYearOnly: boolean) => pay.filter((p) => !thisYearOnly || p.payDate.startsWith(year))
    .reduce((a, p) => a + p.deductions.filter((l) => l.group === group).reduce((x, l) => x + l.amount, 0), 0)
  const [cppDraft, setCppDraft] = useState<string | null>(null)
  const [goalDraft, setGoalDraft] = useState<Record<string, string>>({})

  const commitSetting = async (key: 'monthlySavingsTarget' | 'emergencyGoalMonths', label: string) => {
    const raw = goalDraft[key]
    setGoalDraft((d) => { const { [key]: _x, ...rest } = d; return rest })
    if (raw === undefined) return
    const next = num(raw)
    if (!(next >= 0) || next === data.settings[key]) return
    const prev = data.settings[key]
    await saveSettings({ [key]: next })
    toast({ message: `Saved ${label}`, onUndo: () => saveSettings({ [key]: prev }) })
  }

  return (
    <div>
      <Block title="Update balances" id="balances" aside={
        <label className="flex items-center gap-2 text-[13px] text-ink-2">Balances as of
          <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className={cn(inputClass, 'w-auto py-1 text-[13px]')} />
        </label>
      }>
        <p className="mb-3 max-w-[80ch] text-ink-2">Enter what each account shows today. Only the cash part goes here. For TFSA, FHSA and RRSP accounts the invested part comes from the Investments page. Leave an account blank to skip it.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
            <thead>
              <tr className="text-left text-[12.5px] font-medium text-ink-3">
                <th className="py-2 font-medium">Account</th><th className="py-2 font-medium">Last entered</th>
                <th className="py-2 text-right font-medium">Expected now</th><th className="w-[170px] py-2 pl-4 font-medium">New balance</th><th className="py-2 pl-3 font-medium">Check</th>
              </tr>
            </thead>
            <tbody>
              {mine.map((r) => {
                const d = diffFor(r.acc.id)
                const exp0 = expectedOn(data, r.acc, asOf)
                const stale = r.staleDays !== null && r.staleDays > STALE_DAYS
                const cur = r.acc.currency
                const big = d && Math.abs(d.diff) >= 25 && Math.abs(d.diff) / Math.max(d.exp.expected, 1) > 0.02
                return (
                  <tr key={r.acc.id} className="border-t border-line align-top">
                    <td className="py-2">
                      <span className="font-medium">{r.acc.name}</span>
                      <span className="block text-[12px] text-ink-3">{r.acc.type}, {r.acc.institution}</span>
                    </td>
                    <td className="py-2 tabular-nums">
                      {r.balanceDate ? <>{formatMoney(r.balance, { currency: cur })}<span className="block text-[12px] text-ink-3">{formatDate(r.balanceDate)}</span></> : '—'}
                      {stale && <span className="mt-0.5 flex items-center gap-1 text-[12px] font-medium text-warn"><AlertTriangle size={12} aria-hidden /> Not updated for {Math.floor((r.staleDays ?? 0) / 7)} weeks</span>}
                    </td>
                    <td className="py-2 text-right tabular-nums">{exp0 ? formatMoney(exp0.expected, { currency: cur }) : r.acc.type === 'Checking' ? <span className="text-ink-3">Not tracked</span> : '—'}</td>
                    <td className="py-2 pl-4">
                      <input
                        aria-label={`New balance for ${r.acc.name}`} inputMode="decimal" autoComplete="off" placeholder="0.00"
                        className={cn(inputClass, 'py-1.5 tabular-nums')} aria-invalid={!!balErr[r.acc.id] || undefined}
                        value={vals[r.acc.id] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [r.acc.id]: e.target.value }))}
                      />
                      {cur !== 'CAD' && vals[r.acc.id] && (
                        <input aria-label={`Exchange rate for ${r.acc.name}`} inputMode="decimal" autoComplete="off" className={cn(inputClass, 'mt-1 py-1 text-[12.5px] tabular-nums')}
                          value={rates[r.acc.id] ?? String(data.latestRates[cur])} onChange={(e) => setRates((v) => ({ ...v, [r.acc.id]: e.target.value }))} />
                      )}
                      {balErr[r.acc.id] && <p className="mt-1 text-[12.5px] font-medium text-bad">{balErr[r.acc.id]}</p>}
                    </td>
                    <td className="py-2 pl-3 text-[13px]">
                      {d && (Math.abs(d.diff) < 0.005
                        ? <span className="inline-flex items-center gap-1 text-ink-2"><Check size={14} className="text-good" aria-hidden /> Matches</span>
                        : <span className={cn('inline-flex items-center gap-1 font-medium', big ? 'text-warn' : 'text-ink-2')}>
                            {big && <AlertTriangle size={14} aria-hidden />}{formatMoney(Math.abs(d.diff), { currency: cur })} {d.diff > 0 ? 'more' : 'less'} than expected
                            {big && <span className="block w-full text-[12px] font-normal text-ink-2"> A missed deposit or withdrawal?</span>}
                          </span>)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4"><Button onClick={saveBalances} loading={saving} disabled={entered.length === 0}>Save {entered.length || ''} balance{entered.length === 1 ? '' : 's'}</Button></div>
      </Block>

      <Block title="Add money in or out" id="moves">
        <div className="max-w-[680px]">
          <MoveForm
            data={data} submitLabel="Add entry" keepOpen
            onSubmit={async (m) => {
              const created = await addMove(m)
              toast({ message: `${MOVE_WORD[created.type]} added: ${formatMoney(created.amount, { currency: data.accounts.find((a) => a.id === created.accountId)?.currency })}`, onUndo: () => deleteMove(created.id) })
            }}
          />
        </div>
        <h3 className="mb-2 mt-8 text-[15px] font-semibold">Recent entries</h3>
        {moves.length === 0 ? <EmptyState title="No money in or out yet" body="Deposits, withdrawals, transfers and interest will show here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-[13.5px]">
              <thead>
                <tr className="text-left text-[12.5px] font-medium text-ink-3">
                  <th className="py-2 font-medium">Date</th><th className="py-2 font-medium">What</th><th className="py-2 font-medium">Account</th>
                  <th className="py-2 text-right font-medium">Amount</th><th className="w-[80px]" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {moves.slice(0, movesShown).map((m) => {
                  const acc = data.accounts.find((a) => a.id === m.accountId)
                  const cur = acc?.currency ?? 'CAD'
                  return (
                    <tr key={m.id} className="group h-[var(--row)] border-t border-line hover:bg-hover">
                      <td className="whitespace-nowrap py-1 tabular-nums">{formatDate(m.date)}</td>
                      <td className="py-1"><Cat>{MOVE_WORD[m.type]}</Cat>{m.note && <span className="ml-2 text-[12.5px] text-ink-3">{m.note}</span>}</td>
                      <td className="py-1">{m.type === 'transfer' ? `${nameOf(m.accountId)} to ${nameOf(m.toAccountId)}` : nameOf(m.accountId)}</td>
                      <td className="py-1 text-right tabular-nums">
                        {m.type === 'withdrawal' ? '−' : ''}{formatMoney(m.amount, { currency: cur })}
                        {cur !== 'CAD' && <span className="block text-[12px] text-ink-3">{formatMoney(m.amount * m.rate)} at entry</span>}
                      </td>
                      <td className="py-1 text-right">
                        <span className="inline-flex gap-0.5 opacity-0 transition-opacity duration-100 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                          <button onClick={() => setEditingMove(m)} aria-label={`Edit ${moveLabel(m)}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-ink"><Pencil size={15} strokeWidth={1.8} /></button>
                          <button onClick={() => removeMove(m)} aria-label={`Delete ${moveLabel(m)}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-bad"><Trash2 size={15} strokeWidth={1.8} /></button>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {moves.length > movesShown && <div className="mt-3"><Button variant="ghost" size="sm" onClick={() => setMovesShown((n) => n + 15)}>Show more</Button></div>}
      </Block>

      <Block title="Accounts" id="accounts" aside={
        <Segmented<'list' | 'add'> label="Accounts view" value={accMode} onChange={setAccMode} options={[{ value: 'list', label: 'All accounts' }, { value: 'add', label: 'Add account' }]} />
      }>
        {accMode === 'add' ? (
          <div className="max-w-[680px]">
            <AccountForm data={data} submitLabel="Add account" keepOpen onSubmit={async (a) => {
              const created = await addAccount(a)
              toast({ message: `Account added: ${created.name}`, onUndo: () => updateAccount(created.id, { archived: true }) })
            }} />
          </div>
        ) : (
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="text-left text-[12.5px] font-medium text-ink-3">
                <th className="py-2 font-medium">Account</th><th className="py-2 font-medium">Type</th><th className="py-2 font-medium">Owner</th>
                <th className="py-2 font-medium">Currency</th><th className="py-2 text-right font-medium">Interest</th><th className="w-12" aria-label="Edit" />
              </tr>
            </thead>
            <tbody>
              {data.accounts.filter((a) => !a.archived).map((a) => (
                <tr key={a.id} className="h-[var(--row)] border-t border-line">
                  <td className="py-1 font-medium">{a.name}{a.emergency && <Cat className="ml-2">Emergency</Cat>}<span className="block text-[12px] font-normal text-ink-3">{a.institution}</span></td>
                  <td className="py-1">{a.type}</td>
                  <td className="py-1"><Person id={OWNER_TO_PERSON[a.owner]} /></td>
                  <td className="py-1">{a.currency}</td>
                  <td className="py-1 text-right tabular-nums">{a.interestRate !== undefined ? `${a.interestRate}%` : '—'}</td>
                  <td className="py-1 text-right"><button onClick={() => setEditingAcc(a.id)} aria-label={`Edit ${a.name}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-ink"><Pencil size={15} strokeWidth={1.8} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Block>

      <Block title="Targets" id="targets">
        <div className="grid max-w-[560px] grid-cols-2 gap-4 max-[640px]:grid-cols-1">
          <TextField label="Planned savings per month ($)" inputMode="decimal" autoComplete="off"
            value={goalDraft.monthlySavingsTarget ?? String(data.settings.monthlySavingsTarget)}
            onChange={(e) => setGoalDraft((d) => ({ ...d, monthlySavingsTarget: e.target.value }))} onBlur={() => commitSetting('monthlySavingsTarget', 'the savings target')}
            hint="Compared with what was actually saved on the Analyze tab" />
          <TextField label="Emergency fund goal (months of spending)" inputMode="decimal" autoComplete="off"
            value={goalDraft.emergencyGoalMonths ?? String(data.settings.emergencyGoalMonths)}
            onChange={(e) => setGoalDraft((d) => ({ ...d, emergencyGoalMonths: e.target.value }))} onBlur={() => commitSetting('emergencyGoalMonths', 'the emergency fund goal')} />
        </div>
      </Block>

      <Block title="CPP and EI" id="cpp" aside={<span className="text-[13px] text-ink-3">For information only. Not counted in savings.</span>}>
        <p className="max-w-[80ch] text-[15px]">
          These come off each paycheque and can't be deposited into or taken out. So far this year we have paid <b>{formatMoney(paid('CPP', true))}</b> into CPP and <b>{formatMoney(paid('EI', true))}</b> into EI.
          Since the first paycheque logged: {formatMoney(paid('CPP', false))} CPP and {formatMoney(paid('EI', false))} EI.
        </p>
        <div className="mt-3 max-w-[320px]">
          <TextField label="Estimated CPP pension per month, from your Service Canada statement (optional)" inputMode="decimal" autoComplete="off"
            value={cppDraft ?? (data.settings.cppPensionEstimate !== undefined ? String(data.settings.cppPensionEstimate) : '')}
            onChange={(e) => setCppDraft(e.target.value)}
            onBlur={async () => {
              if (cppDraft === null) return
              const next = cppDraft.trim() === '' ? undefined : num(cppDraft)
              setCppDraft(null)
              if (next !== undefined && !(next >= 0)) return
              const prev = data.settings.cppPensionEstimate
              await saveSettings({ cppPensionEstimate: next })
              toast({ message: 'Saved CPP estimate', onUndo: () => saveSettings({ cppPensionEstimate: prev }) })
            }} />
        </div>
      </Block>

      <SidePanel open={!!editingMove} onClose={() => setEditingMove(null)} title="Edit entry">
        {editingMove && (
          <MoveForm key={editingMove.id} data={data} initial={editingMove} submitLabel="Save changes" onSubmit={async (next) => {
            const before = editingMove
            await updateMove(before.id, next)
            setEditingMove(null)
            toast({ message: 'Saved changes to the entry', onUndo: () => updateMove(before.id, before) })
          }} />
        )}
      </SidePanel>
      <SidePanel open={!!editingAcc} onClose={() => setEditingAcc(null)} title="Edit account">
        {editingAcc && (() => {
          const a = data.accounts.find((x) => x.id === editingAcc)!
          return (
            <AccountForm key={a.id} data={data} initial={a} submitLabel="Save changes" onSubmit={async (next) => {
              await updateAccount(a.id, next)
              setEditingAcc(null)
              toast({ message: `Saved changes to ${next.name}`, onUndo: () => updateAccount(a.id, a) })
            }} />
          )
        })()}
      </SidePanel>

    </div>
  )
}

