import { Plus } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type { Earner, FixedInvestment, InvestData, OtherInvestment, PayoutSchedule, Security, Trade, TradeType } from '@/api/investTypes'
import { SCHEDULES } from '@/api/investTypes'
import type { Account } from '@/api/savingsTypes'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { AmountField, SelectField, TextField } from '@/components/ui/Field'
import { addDays, todayISO } from '@/lib/dates'
import { formatMoney, type Currency } from '@/lib/format'
import { expectedPayout, heldOn, latestPrice, live } from '@/lib/investStats'
import { usePeople } from '@/lib/people'

const num = (s: string) => Number(s.replace(/,/g, ''))
export const investAccounts = (accounts: Account[]) => accounts.filter((a) => !a.archived && ['TFSA', 'FHSA', 'RRSP', 'Other'].includes(a.type))
const OWNER_LABEL = (people: ReturnType<typeof usePeople>, o: Earner) => people.find((p) => p.id === o)?.name ?? o
const focusError = (formId: string) => setTimeout(() => document.getElementById(formId)?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)

/* ---------------- Trades and dividends ---------------- */
type TErr = Partial<Record<'ticker' | 'account' | 'date' | 'qty' | 'price' | 'amount' | 'rate' | 'name', string>>

export function TradeForm({ data, accounts, initial, submitLabel, onSubmit, keepOpen }: {
  data: InvestData; accounts: Account[]; initial?: Trade; submitLabel: string
  onSubmit: (t: Omit<Trade, 'id'>, newSecurity?: Security) => Promise<void> | void; keepOpen?: boolean
}) {
  const people = usePeople()
  const fid = `tr-form-${initial?.id ?? 'new'}`
  const first = useRef<HTMLSelectElement>(null)
  const accs = investAccounts(accounts)
  const [type, setType] = useState<TradeType>(initial?.type ?? 'buy')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [ticker, setTicker] = useState(initial?.ticker ?? '')
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Security['kind']>('Stock')
  const [curNew, setCurNew] = useState<Currency>('USD')
  const [accountId, setAccountId] = useState(initial?.accountId ?? '')
  const [owner, setOwner] = useState<Earner>(initial?.owner ?? 'me')
  const [qty, setQty] = useState(initial?.qty ? String(initial.qty) : '')
  const [price, setPrice] = useState(initial?.price ? String(initial.price) : '')
  const [fees, setFees] = useState(initial ? String(initial.fees) : '0')
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : '')
  const [tax, setTax] = useState(initial ? String(initial.tax) : '0')
  const [reinvested, setReinvested] = useState(initial?.reinvested ?? false)
  const [rate, setRate] = useState(initial ? String(initial.rate) : '1')
  const [errors, setErrors] = useState<TErr>({})
  const [saving, setSaving] = useState(false)

  const T = ticker.trim().toUpperCase()
  const sec = data.securities.find((s) => s.ticker === T)
  const isNew = T !== '' && !sec
  const currency: Currency = sec?.currency ?? (isNew ? curNew : 'CAD')
  const last = sec ? latestPrice(data, T) : undefined

  const pickTicker = (v: string) => {
    setTicker(v)
    const s = data.securities.find((x) => x.ticker === v.trim().toUpperCase())
    if (s) { setRate(String(data.latestRates[s.currency])); const lp = latestPrice(data, s.ticker); if (lp && !price && type !== 'dividend') setPrice(String(lp.price)) }
  }
  const pickAccount = (v: string) => {
    setAccountId(v)
    const a = accs.find((x) => x.id === v)
    if (a && a.owner !== 'joint') setOwner(a.owner)
  }

  const validate = (): TErr => {
    const e: TErr = {}
    if (!T) e.ticker = 'Enter the ticker or name'
    if (isNew && !name.trim()) e.name = 'Give it a name so we can recognise it'
    if (!accountId) e.account = 'Pick an account'
    if (!date) e.date = 'Pick a date'
    if (type !== 'dividend' || reinvested) if (!(num(qty) > 0)) e.qty = type === 'dividend' ? 'Enter the shares bought' : 'Enter a quantity above 0'
    if (type !== 'dividend' && !(num(price) > 0)) e.price = 'Enter a price above 0'
    if (type === 'dividend' && !(num(amount) > 0)) e.amount = 'Enter the dividend received'
    if (currency !== 'CAD' && !(num(rate) > 0)) e.rate = 'Enter the exchange rate you got'
    if (type === 'sell' && T && num(qty) > 0) {
      const held = heldOn(data, T, owner, date, initial?.id)
      if (num(qty) > held) e.qty = held > 0 ? `You held ${held} on that date, so that is too many to sell` : 'No shares held on that date'
    }
    return e
  }
  const check = (k: keyof TErr) => setErrors((p) => ({ ...p, [k]: validate()[k] }))

  const warnings: string[] = []
  const today = todayISO()
  if (date > addDays(today, 60)) warnings.push('That date is far in the future.')
  if (date && date < addDays(today, -365)) warnings.push('That date is more than a year ago.')
  if (type !== 'dividend' && last && num(price) > 0 && Math.abs(num(price) / last.price - 1) > 0.3) warnings.push(`That price is very different from the last known price (${formatMoney(last.price, { currency })}).`)
  if (type !== 'dividend' && T && live(data.trades).some((t) => t.id !== initial?.id && t.date === date && t.ticker === T && t.type === type && t.qty === num(qty) && t.price === num(price))) warnings.push('This looks like a duplicate of an entry already logged.')
  if (type === 'sell' && T && num(qty) > 0 && num(price) > 0) {
    const nearBuy = live(data.trades).some((t) => t.ticker === T && (t.type === 'buy' || t.reinvested) && Math.abs((new Date(t.date).getTime() - new Date(date).getTime()) / 864e5) <= 30)
    if (nearBuy) warnings.push('If this sale is at a loss, it may count as a superficial loss because of a purchase within 30 days. The Analyze tab will flag it.')
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) { focusError(fid); return }
    setSaving(true)
    await onSubmit({
      date, type, ticker: T, qty: type === 'dividend' && !reinvested ? 0 : num(qty), price: type === 'dividend' ? 0 : num(price),
      fees: type === 'dividend' ? 0 : num(fees) || 0, amount: type === 'dividend' ? num(amount) : 0, tax: type === 'dividend' ? num(tax) || 0 : 0,
      reinvested: type === 'dividend' && reinvested, accountId, owner, currency, rate: currency === 'CAD' ? 1 : num(rate),
    }, isNew ? { ticker: T, name: name.trim(), currency, kind } : undefined)
    setSaving(false)
    if (keepOpen) { setQty(''); setPrice(''); setAmount(''); setTax('0'); setErrors({}); first.current?.focus() }
  }

  const total = num(qty) * num(price) + (num(fees) || 0)
  return (
    <form id={fid} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <SelectField ref={first} label="What happened" value={type} onChange={(e) => setType(e.target.value as TradeType)}>
          <option value="buy">Bought</option><option value="sell">Sold</option><option value="dividend">Dividend received</option>
        </SelectField>
        <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => check('date')} error={errors.date} />
        <div>
          <TextField label="Ticker" list="tickers" value={ticker} onChange={(e) => pickTicker(e.target.value)} onBlur={() => check('ticker')} error={errors.ticker} autoComplete="off" hint={sec ? `${sec.name}, ${sec.currency}` : isNew ? 'New. Add its name below' : undefined} />
          <datalist id="tickers">{data.securities.map((s) => <option key={s.ticker} value={s.ticker}>{s.name}</option>)}</datalist>
        </div>
        <SelectField label="Account" value={accountId} onChange={(e) => pickAccount(e.target.value)} onBlur={() => check('account')} error={errors.account}>
          <option value="">Choose…</option>
          {accs.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type})</option>)}
        </SelectField>
        <SelectField label="Whose" value={owner} onChange={(e) => setOwner(e.target.value as Earner)}>
          {(['me', 'wife'] as const).map((o) => <option key={o} value={o}>{OWNER_LABEL(people, o)}</option>)}
        </SelectField>
        {currency !== 'CAD' && <AmountField label="Exchange rate to CAD" value={rate} onChange={(e) => setRate(e.target.value)} onBlur={() => check('rate')} error={errors.rate} hint={`Prefilled with the latest saved rate. Currency: ${currency}`} />}
      </div>
      {isNew && (
        <div className="grid grid-cols-3 gap-4 max-[640px]:grid-cols-1">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" />
          <SelectField label="Kind" value={kind} onChange={(e) => setKind(e.target.value as Security['kind'])}><option>Stock</option><option>ETF</option><option>Fund</option></SelectField>
          <SelectField label="Currency" value={curNew} onChange={(e) => { setCurNew(e.target.value as Currency); setRate(String(data.latestRates[e.target.value as Currency])) }}><option>CAD</option><option>USD</option><option>INR</option></SelectField>
        </div>
      )}
      {type === 'dividend' ? (
        <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
          <AmountField label={`Dividend received (${currency})`} value={amount} onChange={(e) => setAmount(e.target.value)} onBlur={() => check('amount')} error={errors.amount} />
          <AmountField label="Tax withheld" value={tax} onChange={(e) => setTax(e.target.value)} />
          <label className="col-span-2 flex items-center gap-2 text-[13.5px] max-[640px]:col-span-1">
            <input type="checkbox" checked={reinvested} onChange={(e) => setReinvested(e.target.checked)} className="size-4 accent-[var(--role)]" /> It was reinvested
          </label>
          {reinvested && <AmountField label="Shares bought with it" value={qty} onChange={(e) => setQty(e.target.value)} onBlur={() => check('qty')} error={errors.qty} hint="Counts as income and as a purchase in the same account" />}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4 max-[640px]:grid-cols-1">
          <AmountField label="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} onBlur={() => check('qty')} error={errors.qty} />
          <AmountField label={`Price per share (${currency})`} value={price} onChange={(e) => setPrice(e.target.value)} onBlur={() => check('price')} error={errors.price} />
          <AmountField label="Fees" value={fees} onChange={(e) => setFees(e.target.value)} hint={total > 0 ? `${type === 'buy' ? 'Cost' : 'Proceeds'} ${formatMoney(type === 'buy' ? total : total - 2 * (num(fees) || 0), { currency })}` : undefined} />
        </div>
      )}
      {type === 'dividend' && <p className="text-[12.5px] text-ink-3">Dividends count as income and show on the Income page.</p>}
      {warnings.length > 0 && <Banner status="warn">{warnings.map((w) => <p key={w}>{w}</p>)}<p className="text-ink-2">You can still save it.</p></Banner>}
      <div><Button type="submit" loading={saving}>{!initial && <Plus size={16} strokeWidth={2} aria-hidden />}{submitLabel}</Button></div>
    </form>
  )
}

/* ---------------- Fixed-term investments ---------------- */
export function FixedForm({ accounts, data, initial, submitLabel, onSubmit, keepOpen }: {
  accounts: Account[]; data: InvestData; initial?: FixedInvestment; submitLabel: string
  onSubmit: (f: Omit<FixedInvestment, 'id' | 'payouts' | 'lastGenerated'>) => Promise<void> | void; keepOpen?: boolean
}) {
  const people = usePeople()
  const fid = `fx-form-${initial?.id ?? 'new'}`
  const [name, setName] = useState(initial?.name ?? '')
  const [accountId, setAccountId] = useState(initial?.accountId ?? '')
  const [owner, setOwner] = useState<Earner>(initial?.owner ?? 'me')
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'CAD')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [start, setStart] = useState(initial?.start ?? todayISO())
  const [maturity, setMaturity] = useState(initial?.maturity ?? '')
  const [rate, setRate] = useState(initial ? String(initial.rate) : '')
  const [schedule, setSchedule] = useState<PayoutSchedule>(initial?.schedule ?? 'Yearly')
  const [fx, setFx] = useState(initial ? String(initial.rateToCad) : '1')
  const [errors, setErrors] = useState<Partial<Record<'name' | 'account' | 'amount' | 'start' | 'maturity' | 'rate' | 'fx', string>>>({})
  const [saving, setSaving] = useState(false)
  const accs = investAccounts(accounts)

  const validate = () => {
    const e: typeof errors = {}
    if (!name.trim()) e.name = 'Give it a name'
    if (!accountId) e.account = 'Pick an account'
    if (!(num(amount) > 0)) e.amount = 'Enter an amount above 0'
    if (!start) e.start = 'Pick the start date'
    if (!maturity) e.maturity = 'Pick the maturity date'
    else if (start && maturity < start) e.maturity = 'The maturity date cannot be before the start date'
    if (!(num(rate) >= 0) || rate.trim() === '') e.rate = 'Enter the yearly rate'
    if (currency !== 'CAD' && !(num(fx) > 0)) e.fx = 'Enter the exchange rate'
    return e
  }
  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const found = validate(); setErrors(found)
    if (Object.keys(found).length) { focusError(fid); return }
    setSaving(true)
    await onSubmit({ name: name.trim(), accountId, owner, currency, amount: num(amount), start, maturity, rate: num(rate), schedule, rateToCad: currency === 'CAD' ? 1 : num(fx) })
    setSaving(false)
    if (keepOpen) { setName(''); setAmount(''); setMaturity(''); setRate(''); setErrors({}) }
  }
  const exp = num(amount) > 0 && maturity >= start && start && maturity && rate ? expectedPayout({ amount: num(amount), rate: num(rate), schedule, start, maturity }) : null
  return (
    <form id={fid} onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" />
        <SelectField label="Account" value={accountId} onChange={(e) => { setAccountId(e.target.value); const a = accs.find((x) => x.id === e.target.value); if (a && a.owner !== 'joint') setOwner(a.owner) }} error={errors.account}>
          <option value="">Choose…</option>{accs.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type})</option>)}
        </SelectField>
        <SelectField label="Whose" value={owner} onChange={(e) => setOwner(e.target.value as Earner)}>
          {(['me', 'wife'] as const).map((o) => <option key={o} value={o}>{OWNER_LABEL(people, o)}</option>)}
        </SelectField>
        <SelectField label="Currency" value={currency} onChange={(e) => { setCurrency(e.target.value as Currency); setFx(String(data.latestRates[e.target.value as Currency])) }}><option>CAD</option><option>USD</option><option>INR</option></SelectField>
        <AmountField label={`Amount (${currency})`} value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
        <AmountField label="Yearly rate, %" value={rate} onChange={(e) => setRate(e.target.value)} error={errors.rate} />
        <TextField label="Start date" type="date" value={start} onChange={(e) => setStart(e.target.value)} error={errors.start} />
        <TextField label="Maturity date" type="date" value={maturity} onChange={(e) => setMaturity(e.target.value)} error={errors.maturity} />
        <SelectField label="Payout schedule" value={schedule} onChange={(e) => setSchedule(e.target.value as PayoutSchedule)}>{SCHEDULES.map((s) => <option key={s}>{s}</option>)}</SelectField>
        {currency !== 'CAD' && <AmountField label="Exchange rate to CAD" value={fx} onChange={(e) => setFx(e.target.value)} error={errors.fx} />}
      </div>
      {exp !== null && <p className="text-[13px] text-ink-2">Expected interest each payout: {formatMoney(exp, { currency })}. You can change it when you confirm the payout.</p>}
      <div><Button type="submit" loading={saving}>{!initial && <Plus size={16} strokeWidth={2} aria-hidden />}{submitLabel}</Button></div>
    </form>
  )
}

/* ---------------- Other investments ---------------- */
export function OtherForm({ data, onSubmit }: {
  data: InvestData
  onSubmit: (o: Omit<OtherInvestment, 'id' | 'values'> & { value: number; date: string; rate: number }) => Promise<void> | void
}) {
  const people = usePeople()
  const [name, setName] = useState('')
  const [owner, setOwner] = useState<Earner>('me')
  const [currency, setCurrency] = useState<Currency>('CAD')
  const [value, setValue] = useState('')
  const [putIn, setPutIn] = useState('')
  const [date, setDate] = useState(todayISO())
  const [rate, setRate] = useState('1')
  const [errors, setErrors] = useState<Partial<Record<'name' | 'value' | 'putIn', string>>>({})
  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const e: typeof errors = {}
    if (!name.trim()) e.name = 'Give it a name'
    if (!(num(value) > 0)) e.value = 'Enter the current value above 0'
    if (putIn.trim() && !(num(putIn) >= 0)) e.putIn = 'Enter an amount of 0 or more'
    setErrors(e)
    if (Object.keys(e).length) { focusError('ot-form'); return }
    await onSubmit({ name: name.trim(), owner, currency, putIn: putIn.trim() ? num(putIn) : num(value), value: num(value), date, rate: currency === 'CAD' ? 1 : num(rate) })
    setName(''); setValue(''); setPutIn('')
  }
  return (
    <form id="ot-form" onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" />
        <SelectField label="Whose" value={owner} onChange={(e) => setOwner(e.target.value as Earner)}>
          {(['me', 'wife'] as const).map((o) => <option key={o} value={o}>{OWNER_LABEL(people, o)}</option>)}
        </SelectField>
        <SelectField label="Currency" value={currency} onChange={(e) => { setCurrency(e.target.value as Currency); setRate(String(data.latestRates[e.target.value as Currency])) }}><option>CAD</option><option>USD</option><option>INR</option></SelectField>
        <TextField label="Value on" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <AmountField label="Current value" value={value} onChange={(e) => setValue(e.target.value)} error={errors.value} />
        <AmountField label="Total put in (optional)" value={putIn} onChange={(e) => setPutIn(e.target.value)} error={errors.putIn} hint="Leave blank to use the value" />
        {currency !== 'CAD' && <AmountField label="Exchange rate to CAD" value={rate} onChange={(e) => setRate(e.target.value)} />}
      </div>
      <div><Button type="submit"><Plus size={16} strokeWidth={2} aria-hidden />Add investment</Button></div>
    </form>
  )
}
