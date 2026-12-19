import { Plus, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { Earner, IncomeData, Paycheque } from '@/api/incomeTypes'
import type { NewPaycheque } from '@/api/income'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { AmountField, SelectField, TextField, inputClass } from '@/components/ui/Field'
import { Person } from '@/components/ui/Person'
import { addDays, todayISO } from '@/lib/dates'
import { formatMoney } from '@/lib/format'
import { gross, round2, usualNet } from '@/lib/incomeStats'
import { periodFor, payDates } from '@/lib/schedule'
import { cn } from '@/lib/utils'

interface Props {
  data: IncomeData
  initial?: Paycheque
  submitLabel: string
  onSubmit: (p: NewPaycheque, opts: { updateTemplate: boolean }) => Promise<void> | void
  keepOpen?: boolean
}

interface EarnRow { key: number; category: string; amount: string }
interface DedRow { key: number; label: string; group: string; amount: string }
const num = (s: string) => Number(String(s).replace(/,/g, ''))
let rowKey = 0

const EARNERS: Earner[] = ['me', 'wife']

export function PaychequeForm({ data, initial, submitLabel, onSubmit, keepOpen }: Props) {
  const { earningCategories, deductionGroups, accounts } = data.settings
  const idPrefix = initial?.id ?? 'new'
  const firstRef = useRef<HTMLInputElement>(null)

  const fromTemplate = (who: Earner) => {
    const t = data.templates.find((x) => x.who === who)
    return {
      employer: t?.employer ?? '',
      earn: (t?.earnings ?? [{ category: 'Regular pay', amount: 0 }]).map((l) => ({ key: rowKey++, category: l.category, amount: String(l.amount) })),
      ded: (t?.deductions ?? []).map((l) => ({ key: rowKey++, label: l.label, group: l.group, amount: String(l.amount) })),
      net: t ? String(round2(t.earnings.reduce((a, l) => a + l.amount, 0) - t.deductions.reduce((a, l) => a + l.amount, 0))) : '',
      account: t?.account ?? '',
    }
  }

  const start = initial
    ? {
        employer: initial.employer,
        earn: initial.earnings.map((l) => ({ key: rowKey++, category: l.category, amount: String(l.amount) })),
        ded: initial.deductions.map((l) => ({ key: rowKey++, label: l.label, group: l.group, amount: String(l.amount) })),
        net: String(initial.net), account: initial.account ?? '',
      }
    : fromTemplate('me')

  const [who, setWho] = useState<Earner>(initial?.who ?? 'me')
  const [employer, setEmployer] = useState(start.employer)
  const [payDate, setPayDate] = useState(initial?.payDate ?? todayISO())
  const [periodStart, setPeriodStart] = useState(initial?.periodStart ?? '')
  const [periodEnd, setPeriodEnd] = useState(initial?.periodEnd ?? '')
  const [earn, setEarn] = useState<EarnRow[]>(start.earn)
  const [ded, setDed] = useState<DedRow[]>(start.ded)
  const [net, setNet] = useState(start.net)
  const [account, setAccount] = useState(start.account)
  const [updateTemplate, setUpdateTemplate] = useState(false)
  const [notDuplicate, setNotDuplicate] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const g = earn.reduce((a, r) => a + (num(r.amount) || 0), 0)
  const d = ded.reduce((a, r) => a + (num(r.amount) || 0), 0)
  const diff = round2(g - d - (num(net) || 0))
  const balanced = Math.abs(diff) < 0.005

  const pickPerson = (w: Earner) => {
    setWho(w)
    if (!initial) { // new entry: start from that person's template
      const t = fromTemplate(w)
      setEmployer(t.employer); setEarn(t.earn); setDed(t.ded); setNet(t.net); setAccount(t.account)
    }
  }
  const onPayDate = (v: string) => {
    setPayDate(v)
    const t = data.templates.find((x) => x.who === who)
    if (t && v && !periodStart && !periodEnd) { const p = periodFor(t.schedule, v); setPeriodStart(p.start); setPeriodEnd(p.end) }
  }

  const duplicate = data.paycheques.some((p) => !p.deleted && p.id !== initial?.id && p.who === who && p.payDate === payDate && Math.abs(gross(p) - g) < 0.005)

  const warnings = useMemo(() => {
    const w: string[] = []
    if (payDate > addDays(todayISO(), 60)) w.push('That pay date is far in the future.')
    if (payDate && payDate < addDays(todayISO(), -365)) w.push('That pay date is more than a year ago.')
    const last = usualNet(data, who, initial?.id)
    const n = num(net)
    if (last && n > 0 && Math.abs(n - last) / last > 0.25) w.push(`Net pay is quite different from the last one (${formatMoney(last)}). Check the decimal point.`)
    const year = payDate.slice(0, 4)
    const ytd = (group: string) => data.paycheques.filter((p) => !p.deleted && p.id !== initial?.id && p.who === who && p.payDate.startsWith(year) && p.payDate < payDate)
      .reduce((a, p) => a + p.deductions.filter((l) => l.group === group).reduce((x, l) => x + l.amount, 0), 0)
    for (const [grp, cap] of [['CPP', data.settings.cppMax], ['EI', data.settings.eiMax]] as const) {
      if (!ded.some((r) => r.group === grp) && ytd(grp) < cap - 0.01) w.push(`No ${grp} line. That is unusual unless the yearly maximum was reached.`)
    }
    const t = data.templates.find((x) => x.who === who)
    if (t && payDate && !payDates(t.schedule, t.anchor, payDate, payDate).length) w.push("That date doesn't fit this person's pay schedule.")
    return w
  }, [payDate, net, ded, who, data, initial?.id])

  const validate = () => {
    const e: string[] = []
    const f: Record<string, string> = {}
    if (!employer.trim()) f.employer = 'Enter the employer'
    if (!payDate) f.payDate = 'Pick the pay date'
    if (periodStart && periodEnd && periodEnd < periodStart) f.periodEnd = 'The period end is before its start'
    if (payDate && periodStart && payDate < periodStart) f.payDate = 'The pay date is before the period start'
    if (!(g > 0)) e.push('Gross pay must be above 0.')
    if (!(num(net) > 0)) f.net = 'Enter the net pay that reached the bank'
    if (earn.some((r) => !r.category || !(num(r.amount) > 0))) e.push('Every earning line needs a category and an amount above 0.')
    if (ded.some((r) => !r.label.trim() || !r.group || r.amount.trim() === '' || !(num(r.amount) >= 0))) e.push('Every deduction needs a label, a group and an amount (it can be 0).')
    if (g > 0 && num(net) > 0 && !balanced) e.push(`Gross minus deductions is ${formatMoney(g - d)}, but net pay is ${formatMoney(num(net))}. Fix the ${formatMoney(Math.abs(diff))} difference to save.`)
    if (duplicate && !notDuplicate) e.push('A paycheque for this person, date and gross already exists. Tick the box below if this is a different one.')
    return { e, f }
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const { e, f } = validate()
    setErrors(e); setFieldErr(f)
    if (e.length || Object.keys(f).length) {
      setTimeout(() => document.getElementById(`pc-form-${idPrefix}`)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    setSaving(true)
    await onSubmit({
      who, employer: employer.trim(), payDate,
      periodStart: periodStart || payDate, periodEnd: periodEnd || payDate,
      earnings: earn.map((r) => ({ category: r.category, amount: num(r.amount) })),
      deductions: ded.map((r) => ({ label: r.label.trim(), group: r.group, amount: num(r.amount) })),
      net: num(net), account: account || undefined,
      ...(initial?.status && { status: initial.status }),
    }, { updateTemplate })
    setSaving(false)
    if (keepOpen) {
      const t = fromTemplate(who)
      setEarn(t.earn); setDed(t.ded); setNet(t.net); setPeriodStart(''); setPeriodEnd(''); setErrors([]); setFieldErr({}); setNotDuplicate(false)
      firstRef.current?.focus()
    }
  }

  const lineInput = cn(inputClass, 'py-1.5 text-[13.5px]')

  return (
    <form id={`pc-form-${idPrefix}`} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Whose paycheque</legend>
        <div className="flex gap-2">
          {EARNERS.map((e) => (
            <label key={e} className="relative">
              <input type="radio" name={`who-${idPrefix}`} className="peer sr-only" checked={who === e} onChange={() => pickPerson(e)} disabled={!!initial} />
              <span className="flex cursor-pointer items-center rounded-md border border-line-strong px-2.5 py-1 text-[13px] hover:bg-hover peer-checked:border-role peer-checked:bg-[color-mix(in_srgb,var(--role)_10%,var(--bg))] peer-disabled:cursor-default peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-role">
                <Person id={e} />
              </span>
            </label>
          ))}
        </div>
        {!initial && <p className="mt-1.5 text-[12.5px] text-ink-3">The lines below start from this person's template. Change anything that was different this time.</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <TextField ref={firstRef} label="Employer" value={employer} onChange={(e) => setEmployer(e.target.value)} error={fieldErr.employer} autoComplete="off" />
        <TextField label="Pay date" type="date" value={payDate} onChange={(e) => onPayDate(e.target.value)} error={fieldErr.payDate} />
        <TextField label="Pay period start" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
        <TextField label="Pay period end" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} error={fieldErr.periodEnd} />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Earnings (gross pay)</legend>
        <div className="flex flex-col gap-2">
          {earn.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[1fr_130px_32px] items-center gap-2">
              <select aria-label={`Earning ${i + 1} category`} className={lineInput} value={r.category} onChange={(e) => setEarn((rows) => rows.map((x) => x.key === r.key ? { ...x, category: e.target.value } : x))}>
                {earningCategories.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input aria-label={`Earning ${i + 1} amount`} inputMode="decimal" autoComplete="off" placeholder="0.00" className={cn(lineInput, 'tabular-nums')} value={r.amount} onChange={(e) => setEarn((rows) => rows.map((x) => x.key === r.key ? { ...x, amount: e.target.value } : x))} />
              <button type="button" aria-label={`Remove earning ${i + 1}`} disabled={earn.length === 1} onClick={() => setEarn((rows) => rows.filter((x) => x.key !== r.key))} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-hover disabled:opacity-30"><X size={15} /></button>
            </div>
          ))}
        </div>
        <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setEarn((rows) => [...rows, { key: rowKey++, category: earningCategories[0], amount: '' }])}><Plus size={13} /> Add earning</Button>
        <p className="mt-2 text-[14px] tabular-nums">Gross pay <b>{formatMoney(g)}</b></p>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Deductions</legend>
        <div className="flex flex-col gap-2">
          {ded.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[1fr_120px_110px_32px] items-center gap-2 max-[640px]:grid-cols-[1fr_100px_90px_32px]">
              <input aria-label={`Deduction ${i + 1} label`} className={lineInput} value={r.label} placeholder="Label" onChange={(e) => setDed((rows) => rows.map((x) => x.key === r.key ? { ...x, label: e.target.value } : x))} />
              <select aria-label={`Deduction ${i + 1} group`} className={lineInput} value={r.group} onChange={(e) => setDed((rows) => rows.map((x) => x.key === r.key ? { ...x, group: e.target.value } : x))}>
                {deductionGroups.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input aria-label={`Deduction ${i + 1} amount`} inputMode="decimal" autoComplete="off" placeholder="0.00" className={cn(lineInput, 'tabular-nums')} value={r.amount} onChange={(e) => setDed((rows) => rows.map((x) => x.key === r.key ? { ...x, amount: e.target.value } : x))} />
              <button type="button" aria-label={`Remove deduction ${i + 1}`} onClick={() => setDed((rows) => rows.filter((x) => x.key !== r.key))} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-hover"><X size={15} /></button>
            </div>
          ))}
        </div>
        <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setDed((rows) => [...rows, { key: rowKey++, label: '', group: deductionGroups[0], amount: '' }])}><Plus size={13} /> Add deduction</Button>
        <p className="mt-2 text-[14px] tabular-nums">Total deductions <b>{formatMoney(d)}</b></p>
      </fieldset>

      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <AmountField label="Net pay (what reached the bank)" value={net} onChange={(e) => setNet(e.target.value)} error={fieldErr.net} placeholder="0.00" />
        <SelectField label="Account it landed in (optional)" value={account} onChange={(e) => setAccount(e.target.value)}>
          <option value="">Not set</option>
          {accounts.map((a) => <option key={a}>{a}</option>)}
        </SelectField>
      </div>

      <output aria-live="polite" className={cn('rounded-md border px-3 py-2 text-[14px] tabular-nums', balanced && g > 0 ? 'border-line text-ink-2' : 'border-line-strong')}>
        {formatMoney(g)} gross − {formatMoney(d)} deductions = <b>{formatMoney(g - d)}</b>
        {num(net) > 0 && (balanced
          ? <span className="ml-2 text-good">Matches net pay</span>
          : <span className="ml-2 font-medium text-bad">{formatMoney(Math.abs(diff))} {diff > 0 ? 'more' : 'less'} than net pay</span>)}
      </output>

      {duplicate && (
        <label className="flex items-center gap-2 text-[13.5px]">
          <input type="checkbox" checked={notDuplicate} onChange={(e) => setNotDuplicate(e.target.checked)} className="size-4 accent-[var(--role)]" />
          This is a different paycheque, not a duplicate
        </label>
      )}
      {initial?.status === 'pending' && (
        <label className="flex items-center gap-2 text-[13.5px]">
          <input type="checkbox" checked={updateTemplate} onChange={(e) => setUpdateTemplate(e.target.checked)} className="size-4 accent-[var(--role)]" />
          Use these amounts for next time (update the template)
        </label>
      )}

      {errors.length > 0 && <Banner status="bad">{errors.map((m) => <p key={m}>{m}</p>)}</Banner>}
      {warnings.length > 0 && <Banner status="warn">{warnings.map((m) => <p key={m}>{m}</p>)}<p className="text-ink-2">You can still save it.</p></Banner>}

      <div><Button type="submit" loading={saving}>{submitLabel}</Button></div>
    </form>
  )
}

