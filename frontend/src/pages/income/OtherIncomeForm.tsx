import { Plus } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type { Earner, IncomeData, OtherIncome } from '@/api/incomeTypes'
import type { NewOther } from '@/api/income'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { AmountField, SelectField, TextField } from '@/components/ui/Field'
import { Person } from '@/components/ui/Person'
import { addDays, todayISO } from '@/lib/dates'

interface Props {
  data: IncomeData
  initial?: OtherIncome
  submitLabel: string
  onSubmit: (o: NewOther) => Promise<void> | void
  keepOpen?: boolean
}
type Errors = Partial<Record<'amount' | 'date' | 'type' | 'source', string>>
const num = (s: string) => Number(s.replace(/,/g, ''))

export function OtherIncomeForm({ data, initial, submitLabel, onSubmit, keepOpen }: Props) {
  const id = initial?.id ?? 'new'
  const amountRef = useRef<HTMLInputElement>(null)
  const [who, setWho] = useState<Earner>(initial?.who ?? 'me')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [type, setType] = useState(initial?.type ?? '')
  const [source, setSource] = useState(initial?.source ?? '')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  const validate = (): Errors => {
    const e: Errors = {}
    if (!(num(amount) > 0)) e.amount = 'Enter an amount greater than 0'
    if (!date) e.date = 'Pick a date'
    if (!type) e.type = 'Pick a type'
    if (!source.trim()) e.source = 'Enter who paid it'
    return e
  }
  const check = (k: keyof Errors) => setErrors((p) => ({ ...p, [k]: validate()[k] }))

  const warnings: string[] = []
  if (date > addDays(todayISO(), 60)) warnings.push('That date is far in the future.')
  if (date && date < addDays(todayISO(), -365)) warnings.push('That date is more than a year ago.')
  if (num(amount) > 0 && data.other.some((o) => !o.deleted && o.id !== initial?.id && o.who === who && o.date === date && o.type === type && Math.abs(o.amount - num(amount)) < 0.005)) {
    warnings.push('Looks like a duplicate: same person, date, type and amount as an existing entry.')
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) {
      setTimeout(() => document.getElementById(`oi-form-${id}`)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    setSaving(true)
    await onSubmit({ who, date, type, source: source.trim(), amount: num(amount), note: note.trim() || undefined })
    setSaving(false)
    if (keepOpen) { setAmount(''); setSource(''); setNote(''); setErrors({}); amountRef.current?.focus() }
  }

  return (
    <form id={`oi-form-${id}`} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Whose income</legend>
        <div className="flex gap-2">
          {(['me', 'wife'] as const).map((e) => (
            <label key={e} className="relative">
              <input type="radio" name={`oi-who-${id}`} className="peer sr-only" checked={who === e} onChange={() => setWho(e)} />
              <span className="flex cursor-pointer items-center rounded-md border border-line-strong px-2.5 py-1 text-[13px] hover:bg-hover peer-checked:border-role peer-checked:bg-[color-mix(in_srgb,var(--role)_10%,var(--bg))] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-role"><Person id={e} /></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-[1fr_1fr] gap-4 max-[640px]:grid-cols-1">
        <AmountField ref={amountRef} label="Amount" value={amount} placeholder="0.00" onChange={(e) => setAmount(e.target.value)} onBlur={() => check('amount')} error={errors.amount} inputClassName="text-[26px] font-semibold tracking-[-0.02em] py-1.5" />
        <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => check('date')} error={errors.date} />
        <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)} onBlur={() => check('type')} error={errors.type}>
          <option value="">Choose…</option>
          {data.settings.otherIncomeTypes.map((t) => <option key={t}>{t}</option>)}
        </SelectField>
        <TextField label="Source (who paid it)" value={source} onChange={(e) => setSource(e.target.value)} onBlur={() => check('source')} error={errors.source} autoComplete="off" placeholder="Client, bank or government body" />
      </div>
      <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
      {warnings.length > 0 && <Banner status="warn">{warnings.map((w) => <p key={w}>{w}</p>)}<p className="text-ink-2">You can still save it.</p></Banner>}
      <div><Button type="submit" loading={saving}>{!initial && <Plus size={16} strokeWidth={2} aria-hidden />}{submitLabel}</Button></div>
    </form>
  )
}
