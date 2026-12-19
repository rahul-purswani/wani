import { Plus } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type { Account, AccountType, Move, MoveType, Owner, SavingsData } from '@/api/savingsTypes'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { AmountField, SelectField, TextField } from '@/components/ui/Field'
import { addDays, todayISO } from '@/lib/dates'
import { formatMoney, type Currency } from '@/lib/format'
import { usePeople, type PersonId } from '@/lib/people'

const num = (s: string) => Number(s.replace(/,/g, ''))
export const OWNER_TO_PERSON: Record<Owner, PersonId> = { me: 'me', wife: 'wife', joint: 'shared' }
const MOVE_LABEL: Record<MoveType, string> = { deposit: 'Deposit', withdrawal: 'Withdrawal', transfer: 'Transfer between our accounts', interest: 'Interest paid' }

/* ---------------- Money in and out ---------------- */
type MoveErrors = Partial<Record<'amount' | 'account' | 'to' | 'date' | 'rate', string>>

interface MoveProps {
  data: SavingsData
  initial?: Move
  submitLabel: string
  onSubmit: (m: Omit<Move, 'id'>) => Promise<void> | void
  keepOpen?: boolean
}

export function MoveForm({ data, initial, submitLabel, onSubmit, keepOpen }: MoveProps) {
  const id = initial?.id ?? 'new'
  const amountRef = useRef<HTMLInputElement>(null)
  const accounts = data.accounts.filter((a) => !a.archived)
  const [type, setType] = useState<MoveType>(initial?.type ?? 'deposit')
  const [accountId, setAccountId] = useState(initial?.accountId ?? '')
  const [toId, setToId] = useState(initial?.toAccountId ?? '')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [rate, setRate] = useState(initial ? String(initial.rate) : '1')
  const [note, setNote] = useState(initial?.note ?? '')
  const [errors, setErrors] = useState<MoveErrors>({})
  const [saving, setSaving] = useState(false)

  const acc = accounts.find((a) => a.id === accountId)
  const to = accounts.find((a) => a.id === toId)
  const currency: Currency = acc?.currency ?? 'CAD'
  const pickAccount = (v: string) => {
    setAccountId(v)
    const a = accounts.find((x) => x.id === v)
    if (a) setRate(String(data.latestRates[a.currency]))
  }

  const validate = (): MoveErrors => {
    const e: MoveErrors = {}
    if (!(num(amount) > 0)) e.amount = 'Enter an amount greater than 0'
    if (!accountId) e.account = 'Pick an account'
    if (!date) e.date = 'Pick a date'
    if (type === 'transfer') {
      if (!toId) e.to = 'Pick the account it went to'
      else if (toId === accountId) e.to = 'Pick a different account'
      else if (acc && to && acc.currency !== to.currency) e.to = 'Transfers between currencies are not supported yet. Log a withdrawal and a deposit instead.'
    }
    if (currency !== 'CAD' && !(num(rate) > 0)) e.rate = 'Enter the exchange rate you got'
    return e
  }
  const check = (k: keyof MoveErrors) => setErrors((p) => ({ ...p, [k]: validate()[k] }))

  const warnings: string[] = []
  if (date > addDays(todayISO(), 60)) warnings.push('That date is far in the future.')
  if (date && date < addDays(todayISO(), -365)) warnings.push('That date is more than a year ago.')
  if (type === 'withdrawal' && acc && acc.type !== 'Checking' && num(amount) > 0) {
    const last = data.balances.filter((b) => b.accountId === acc.id && !b.deleted).sort((a, b) => a.date.localeCompare(b.date)).at(-1)
    if (last && num(amount) > last.balance) warnings.push(`That is more than the last balance entered for ${acc.name} (${formatMoney(last.balance, { currency: acc.currency })}).`)
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) {
      setTimeout(() => document.getElementById(`mv-form-${id}`)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    setSaving(true)
    await onSubmit({
      date, type, accountId, ...(type === 'transfer' ? { toAccountId: toId } : {}),
      amount: num(amount), rate: currency === 'CAD' ? 1 : num(rate), note: note.trim() || undefined,
    })
    setSaving(false)
    if (keepOpen) { setAmount(''); setNote(''); setErrors({}); amountRef.current?.focus() }
  }

  return (
    <form id={`mv-form-${id}`} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <SelectField label="What happened" value={type} onChange={(e) => setType(e.target.value as MoveType)}>
          {(Object.keys(MOVE_LABEL) as MoveType[]).map((t) => <option key={t} value={t}>{MOVE_LABEL[t]}</option>)}
        </SelectField>
        <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => check('date')} error={errors.date} />
        <SelectField label={type === 'transfer' || type === 'withdrawal' ? 'From account' : 'Account'} value={accountId} onChange={(e) => pickAccount(e.target.value)} onBlur={() => check('account')} error={errors.account}>
          <option value="">Choose…</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </SelectField>
        {type === 'transfer' && (
          <SelectField label="To account" value={toId} onChange={(e) => setToId(e.target.value)} onBlur={() => check('to')} error={errors.to}>
            <option value="">Choose…</option>
            {accounts.filter((a) => a.id !== accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectField>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <AmountField ref={amountRef} label={`Amount${currency !== 'CAD' ? ` (${currency})` : ''}`} value={amount} placeholder="0.00" onChange={(e) => setAmount(e.target.value)} onBlur={() => check('amount')} error={errors.amount} inputClassName="text-[26px] font-semibold tracking-[-0.02em] py-1.5" />
        {currency !== 'CAD' && (
          <AmountField label="Exchange rate to CAD" value={rate} onChange={(e) => setRate(e.target.value)} onBlur={() => check('rate')} error={errors.rate}
            hint={num(amount) > 0 ? `= ${formatMoney(num(amount) * (num(rate) || 0))} CAD` : 'Prefilled with the latest saved rate'} />
        )}
      </div>
      <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
      {type === 'interest' && <p className="text-[12.5px] text-ink-3">Interest counts as income and will show on the Income page.</p>}
      {type === 'transfer' && <p className="text-[12.5px] text-ink-3">A transfer between our own accounts is not income or an expense.</p>}
      {warnings.length > 0 && <Banner status="warn">{warnings.map((w) => <p key={w}>{w}</p>)}<p className="text-ink-2">You can still save it.</p></Banner>}
      <div><Button type="submit" loading={saving}>{!initial && <Plus size={16} strokeWidth={2} aria-hidden />}{submitLabel}</Button></div>
    </form>
  )
}

/* ---------------- Accounts ---------------- */
interface AccProps {
  data: SavingsData
  initial?: Account
  submitLabel: string
  onSubmit: (a: Omit<Account, 'id'>) => Promise<void> | void
  keepOpen?: boolean
}

export function AccountForm({ data, initial, submitLabel, onSubmit, keepOpen }: AccProps) {
  const people = usePeople()
  const id = initial?.id ?? 'new'
  const [name, setName] = useState(initial?.name ?? '')
  const [type, setType] = useState<AccountType>(initial?.type ?? 'Savings')
  const [institution, setInstitution] = useState(initial?.institution ?? '')
  const [owner, setOwner] = useState<Owner>(initial?.owner ?? 'joint')
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'CAD')
  const [interest, setInterest] = useState(initial?.interestRate !== undefined ? String(initial.interestRate) : '')
  const [emergency, setEmergency] = useState(initial?.emergency ?? false)
  const [errors, setErrors] = useState<Partial<Record<'name' | 'institution' | 'interest', string>>>({})
  const [saving, setSaving] = useState(false)

  const validate = () => {
    const e: typeof errors = {}
    if (!name.trim()) e.name = 'Give the account a name'
    if (!institution.trim()) e.institution = 'Enter the bank or institution'
    if (interest.trim() && !(num(interest) >= 0 && num(interest) < 100)) e.interest = 'Enter a yearly rate between 0 and 100'
    return e
  }
  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) { setTimeout(() => document.getElementById(`ac-form-${id}`)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0); return }
    setSaving(true)
    await onSubmit({ name: name.trim(), type, institution: institution.trim(), owner, currency, interestRate: interest.trim() ? num(interest) : undefined, emergency })
    setSaving(false)
    if (keepOpen) { setName(''); setInterest(''); setEmergency(false); setErrors({}) }
  }
  const ownerLabel = (o: Owner) => people.find((p) => p.id === OWNER_TO_PERSON[o])?.name ?? o

  return (
    <form id={`ac-form-${id}`} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <TextField label="Account name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" />
        <TextField label="Bank or institution" value={institution} onChange={(e) => setInstitution(e.target.value)} error={errors.institution} autoComplete="off" />
        <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
          {data.settings.accountTypes.map((t) => <option key={t}>{t}</option>)}
        </SelectField>
        <SelectField label="Owner" value={owner} onChange={(e) => setOwner(e.target.value as Owner)}>
          {(['me', 'wife', 'joint'] as const).map((o) => <option key={o} value={o}>{o === 'joint' ? 'Joint' : ownerLabel(o)}</option>)}
        </SelectField>
        <SelectField label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
          {(['CAD', 'USD', 'INR'] as const).map((c) => <option key={c}>{c}</option>)}
        </SelectField>
        <AmountField label="Yearly interest rate, % (optional)" value={interest} onChange={(e) => setInterest(e.target.value)} error={errors.interest} />
      </div>
      <label className="flex items-center gap-2 text-[13.5px]">
        <input type="checkbox" checked={emergency} onChange={(e) => setEmergency(e.target.checked)} className="size-4 accent-[var(--role)]" />
        Count this as emergency money
      </label>
      {['TFSA', 'FHSA', 'RRSP'].includes(type) && <p className="text-[12.5px] text-ink-3">This account can hold cash and investments. Enter only the cash part here. The invested part comes from the Investments page.</p>}
      <div><Button type="submit" loading={saving}>{!initial && <Plus size={16} strokeWidth={2} aria-hidden />}{submitLabel}</Button></div>
    </form>
  )
}
