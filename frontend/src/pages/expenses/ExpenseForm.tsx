import { Plus } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { Expense, ExpenseData } from '@/api/types'
import type { NewExpense } from '@/api/expenses'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { AmountField, SelectField, TextField } from '@/components/ui/Field'
import { Person } from '@/components/ui/Person'
import { addDays, todayISO } from '@/lib/dates'
import { formatMoney, type Currency } from '@/lib/format'
import { usePeople, type PersonId } from '@/lib/people'
import { cn } from '@/lib/utils'

interface Props {
  data: ExpenseData
  /** Set when editing an existing entry */
  initial?: Expense
  submitLabel: string
  onSubmit: (e: NewExpense) => Promise<void> | void
  /** Add keeps the form open for the next entry; edit closes the panel itself */
  keepOpen?: boolean
}

type Errors = Partial<Record<'amount' | 'date' | 'merchant' | 'category' | 'subcategory' | 'rate', string>>

const num = (s: string) => Number(s.replace(/,/g, ''))

export function ExpenseForm({ data, initial, submitLabel, onSubmit, keepOpen }: Props) {
  const people = usePeople()
  const { categories, subcategories, accounts, latestRates } = data.settings
  const amountRef = useRef<HTMLInputElement>(null)

  const [type, setType] = useState<Expense['type']>(initial?.type ?? 'expense')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'CAD')
  const [rate, setRate] = useState(initial ? String(initial.rate) : '1')
  const [merchant, setMerchant] = useState(initial?.merchant ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [subcategory, setSubcategory] = useState(initial?.subcategory ?? '')
  const [who, setWho] = useState<PersonId>(initial?.who ?? 'shared')
  const [account, setAccount] = useState(initial?.account ?? '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  const cad = (Number.isFinite(num(amount)) ? num(amount) : 0) * (currency === 'CAD' ? 1 : num(rate) || 0)

  const validate = (): Errors => {
    const e: Errors = {}
    if (!(num(amount) > 0)) e.amount = 'Enter an amount greater than 0'
    if (!date) e.date = 'Pick a date'
    if (!merchant.trim()) e.merchant = 'Enter where the money went'
    if (!category) e.category = 'Pick a category'
    if (!subcategory) e.subcategory = 'Pick a subcategory'
    if (currency !== 'CAD' && !(num(rate) > 0)) e.rate = 'Enter the exchange rate you got'
    return e
  }
  // Validation runs on blur and on submit, never on every keystroke
  const check = (key: keyof Errors) => setErrors((prev) => ({ ...prev, [key]: validate()[key] }))

  // Warns but allows the save
  const warnings = useMemo(() => {
    const w: string[] = []
    if (date && date > addDays(todayISO(), 60)) w.push('That date is far in the future.')
    if (date && date < addDays(todayISO(), -365)) w.push('That date is more than a year ago.')
    const peers = data.expenses.filter((x) => !x.deleted && x.status === 'confirmed' && x.subcategory === subcategory && x.id !== initial?.id)
    if (subcategory && peers.length >= 5 && cad > 200) {
      const avg = peers.reduce((a, x) => a + x.amountCad, 0) / peers.length
      if (cad > avg * 3) w.push(`That is about ${Math.round(cad / avg)} times the usual ${subcategory.toLowerCase()} amount (${formatMoney(avg, { decimals: 0 })}).`)
    }
    if (cad > 0 && category && data.expenses.some((x) => !x.deleted && x.id !== initial?.id && x.date === date && x.category === category && Math.abs(x.amountCad - cad) < 0.005)) {
      w.push('Looks like a duplicate: same date, amount and category as an existing entry.')
    }
    return w
  }, [date, cad, category, subcategory, data.expenses, initial?.id])

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) {
      // Wait for the error state to render, then focus the first field with a problem
      setTimeout(() => document.getElementById(`exp-form-${initial?.id ?? 'new'}`)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    setSaving(true)
    const r = currency === 'CAD' ? 1 : num(rate)
    await onSubmit({
      date, type, merchant: merchant.trim(), category, subcategory, who,
      account: account || undefined, note: note.trim() || undefined,
      amount: num(amount), currency, rate: r, amountCad: Math.round(num(amount) * r * 100) / 100,
      ...(initial?.status && { status: initial.status }),
      ...(initial?.planId && { planId: initial.planId }),
      ...(initial?.fixedRuleId && { fixedRuleId: initial.fixedRuleId }),
    })
    setSaving(false)
    if (keepOpen) {
      // Form stays open for the next entry: clear what changes each time, keep date, person and currency
      setAmount(''); setMerchant(''); setNote(''); setErrors({})
      amountRef.current?.focus()
    }
  }

  return (
    <form id={`exp-form-${initial?.id ?? 'new'}`} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div role="radiogroup" aria-label="Entry type" className="inline-flex w-fit gap-0.5 rounded-lg bg-panel-2 p-[3px]">
        {(['expense', 'refund'] as const).map((t) => (
          <label key={t} className="relative">
            <input type="radio" name={`type-${initial?.id ?? 'new'}`} className="peer sr-only" checked={type === t} onChange={() => setType(t)} />
            <span className="block cursor-pointer rounded-md px-3 py-1 text-[13px] font-medium capitalize text-ink-2 peer-checked:bg-bg peer-checked:text-ink peer-checked:shadow-[var(--shadow-seg)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-role">
              {t}
            </span>
          </label>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_110px] gap-4">
        <AmountField
          ref={amountRef} label={type === 'refund' ? 'Refund amount' : 'Amount'} value={amount} placeholder="0.00"
          onChange={(e) => setAmount(e.target.value)} onBlur={() => check('amount')} error={errors.amount}
          inputClassName="text-[26px] font-semibold tracking-[-0.02em] py-1.5"
        />
        <SelectField label="Currency" value={currency} onChange={(e) => { const c = e.target.value as Currency; setCurrency(c); setRate(String(latestRates[c])) }}>
          {(['CAD', 'USD', 'INR'] as const).map((c) => <option key={c}>{c}</option>)}
        </SelectField>
      </div>

      {currency !== 'CAD' && (
        <div className="grid grid-cols-2 items-end gap-4">
          <AmountField label="Exchange rate to CAD" value={rate} onChange={(e) => setRate(e.target.value)} onBlur={() => check('rate')} error={errors.rate} hint="Prefilled with the latest saved rate. Change it to the rate you actually got." />
          <output className="pb-2 text-[14px] tabular-nums text-ink-2" aria-live="polite">= {formatMoney(cad)} CAD</output>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => check('date')} error={errors.date} />
        <TextField label="Merchant" value={merchant} onChange={(e) => setMerchant(e.target.value)} onBlur={() => check('merchant')} error={errors.merchant} autoComplete="off" placeholder="Where did it go?" />
        <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value)} onBlur={() => check('category')} error={errors.category}>
          <option value="">Choose…</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </SelectField>
        <SelectField label="Subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} onBlur={() => check('subcategory')} error={errors.subcategory}>
          <option value="">Choose…</option>
          {subcategories.map((s) => <option key={s.name}>{s.name}</option>)}
        </SelectField>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Who spent it</legend>
        <div className="flex flex-wrap gap-2">
          {people.map((p) => (
            <label key={p.id} className="relative">
              <input type="radio" name={`who-${initial?.id ?? 'new'}`} className="peer sr-only" checked={who === p.id} onChange={() => setWho(p.id)} />
              <span className={cn('flex cursor-pointer items-center rounded-md border border-line-strong px-2.5 py-1 text-[13px] hover:bg-hover', 'peer-checked:border-role peer-checked:bg-[color-mix(in_srgb,var(--role)_10%,var(--bg))] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-role')}>
                <Person id={p.id} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <SelectField label="Account or card (optional)" value={account} onChange={(e) => setAccount(e.target.value)}>
          <option value="">Not set</option>
          {accounts.map((a) => <option key={a}>{a}</option>)}
        </SelectField>
        <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
      </div>

      {warnings.length > 0 && (
        <Banner status="warn">
          {warnings.map((w) => <p key={w}>{w}</p>)}
          <p className="text-ink-2">You can still save it.</p>
        </Banner>
      )}

      <div>
        <Button type="submit" loading={saving}>
          {!initial && <Plus size={16} strokeWidth={2} aria-hidden />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
