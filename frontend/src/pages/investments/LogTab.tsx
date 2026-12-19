import { AlertTriangle, Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addFixed, addOther, addOtherValue, addPrices, addSecurity, addTrade, confirmPayout, deleteTrade, removeOtherValue, removePrices,
  restoreTrade, saveSettings, unconfirmPayout, updateFixed, updateTrade,
} from '@/api/invest'
import type { Earner, InvestData, RegisteredType, Trade } from '@/api/investTypes'
import type { Account } from '@/api/savingsTypes'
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
import { compute, expectedPayout, isActive, latestPrice, live, otherLatest } from '@/lib/investStats'
import { cn } from '@/lib/utils'
import { FixedForm, OtherForm, TradeForm } from './Forms'

const num = (s: string) => Number(s.replace(/,/g, ''))
const STALE = 21
const WORD = { buy: 'Bought', sell: 'Sold', dividend: 'Dividend' } as const

export function LogTab({ data, accounts }: { data: InvestData; accounts: Account[] }) {
  const toast = useToast()
  const [params] = useSearchParams()
  const who = params.get('who')
  const today = todayISO()
  const { holdings } = useMemo(() => compute(data, accounts, today), [data, accounts, today])
  const mine = holdings.filter((h) => !who || h.owner === who)
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—'

  /* ---- Prices ---- */
  const [asOf, setAsOf] = useState(today)
  const [px, setPx] = useState<Record<string, string>>({})
  const [rates, setRates] = useState<Record<string, string>>({})
  const [pxErr, setPxErr] = useState<Record<string, string>>({})
  const tickers = [...new Set(mine.map((h) => h.ticker))]
  const changed = tickers.filter((t) => (px[t] ?? '').trim() !== '')
  const savePrices = async () => {
    const errs: Record<string, string> = {}
    for (const t of changed) if (!(num(px[t]) > 0)) errs[t] = 'Enter a price above 0'
    setPxErr(errs)
    if (Object.keys(errs).length || !changed.length) return
    const created = await addPrices(changed.map((t) => {
      const cur = data.securities.find((s) => s.ticker === t)!.currency
      return { ticker: t, date: asOf, price: num(px[t]), rate: cur === 'CAD' ? 1 : num(rates[t] ?? String(data.latestRates[cur])) || data.latestRates[cur] }
    }))
    setPx({})
    toast({ message: `Saved ${created.length} price${created.length === 1 ? '' : 's'}`, onUndo: () => removePrices(created.map((c) => c.id)) })
  }

  /* ---- Pending payouts ---- */
  const pending = data.fixed.filter((f) => !f.deleted).flatMap((f) => f.payouts.filter((p) => p.status === 'pending').map((p) => ({ f, p })))
  const [payAmt, setPayAmt] = useState<Record<string, string>>({})
  const confirm = async (fid: string, pid: string, expected: number, label: string) => {
    const v = payAmt[pid] !== undefined && payAmt[pid].trim() !== '' ? num(payAmt[pid]) : expected
    if (!(v >= 0)) return
    await confirmPayout(fid, pid, v)
    toast({ message: `Confirmed ${label}`, onUndo: () => unconfirmPayout(fid, pid) })
  }
  const confirmAll = async () => {
    for (const { f, p } of pending) await confirmPayout(f.id, p.id, p.expected)
    toast({ message: `Confirmed ${pending.length} payouts`, onUndo: () => { pending.forEach(({ f, p }) => unconfirmPayout(f.id, p.id)) } })
  }

  /* ---- Trades ---- */
  const [shown, setShown] = useState(12)
  const [editing, setEditing] = useState<Trade | null>(null)
  const trades = live(data.trades).filter((t) => !who || t.owner === who).sort((a, b) => b.date.localeCompare(a.date))
  const label = (t: Trade) => `${WORD[t.type].toLowerCase()} ${t.ticker} on ${formatDate(t.date)}`
  const removeTrade = async (t: Trade) => { await deleteTrade(t.id); toast({ message: `Deleted: ${label(t)}`, onUndo: () => restoreTrade(t.id) }) }
  const saveTrade = async (t: Omit<Trade, 'id'>, sec?: Parameters<typeof addSecurity>[0]) => {
    if (sec) await addSecurity(sec)
    const created = await addTrade(t)
    toast({ message: `${WORD[created.type]} added: ${created.ticker}`, onUndo: () => deleteTrade(created.id) })
  }

  /* ---- Fixed and other ---- */
  const [fixedMode, setFixedMode] = useState<'list' | 'add'>('list')
  const [otherMode, setOtherMode] = useState<'list' | 'add'>('list')
  const [otherVals, setOtherVals] = useState<Record<string, string>>({})

  /* ---- Contribution room ---- */
  const [roomDraft, setRoomDraft] = useState<Record<string, string>>({})
  const commitRoom = async (key: string, apply: (n: number) => Partial<InvestData['settings']>, orig: number, name: string) => {
    const raw = roomDraft[key]
    setRoomDraft((d) => { const { [key]: _x, ...rest } = d; return rest })
    if (raw === undefined) return
    const next = num(raw)
    if (!(next >= 0) || next === orig) return
    const before = data.settings
    await saveSettings(apply(next))
    toast({ message: `Saved ${name}`, onUndo: () => saveSettings(before) })
  }
  const roomTypes: RegisteredType[] = ['TFSA', 'RRSP', 'FHSA']

  return (
    <div>
      <Block title="Update share prices" id="prices" aside={
        <label className="flex items-center gap-2 text-[13px] text-ink-2">Prices as of
          <input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className={cn(inputClass, 'w-auto py-1 text-[13px]')} />
        </label>
      }>
        <p className="mb-3 max-w-[80ch] text-ink-2">The latest price is shown for each stock we hold. Type a new price only where it moved.</p>
        {tickers.length === 0 ? <EmptyState title="No holdings yet" body="Add a purchase below and the stock will appear here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-[13.5px]">
              <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-2 font-medium">Holding</th><th className="py-2 text-right font-medium">Last price</th><th className="w-[170px] py-2 pl-4 font-medium">New price</th><th className="py-2 pl-3 font-medium">Check</th></tr></thead>
              <tbody>
                {tickers.map((t) => {
                  const sec = data.securities.find((s) => s.ticker === t)!
                  const lp = latestPrice(data, t)
                  const stale = lp && Math.floor((Date.parse(today) - Date.parse(lp.date)) / 864e5) > STALE
                  const v = num(px[t] ?? '')
                  const jump = lp && v > 0 ? v / lp.price - 1 : null
                  return (
                    <tr key={t} className="border-t border-line align-top">
                      <td className="py-2"><span className="font-medium">{t}</span><span className="block text-[12px] text-ink-3">{sec.name}</span></td>
                      <td className="py-2 text-right tabular-nums">{lp ? formatMoney(lp.price, { currency: sec.currency }) : '—'}{lp && <span className="block text-[12px] text-ink-3">{formatDate(lp.date)}</span>}
                        {stale && <span className="mt-0.5 flex items-center justify-end gap-1 text-[12px] font-medium text-warn"><AlertTriangle size={12} aria-hidden /> Not updated for weeks</span>}</td>
                      <td className="py-2 pl-4">
                        <input aria-label={`New price for ${t}`} inputMode="decimal" autoComplete="off" placeholder={lp ? String(lp.price) : '0.00'} aria-invalid={!!pxErr[t] || undefined}
                          className={cn(inputClass, 'py-1.5 tabular-nums')} value={px[t] ?? ''} onChange={(e) => setPx((p) => ({ ...p, [t]: e.target.value }))} />
                        {sec.currency !== 'CAD' && px[t] && <input aria-label={`Exchange rate for ${t}`} inputMode="decimal" className={cn(inputClass, 'mt-1 py-1 text-[12.5px] tabular-nums')} value={rates[t] ?? String(data.latestRates[sec.currency])} onChange={(e) => setRates((p) => ({ ...p, [t]: e.target.value }))} />}
                        {pxErr[t] && <p className="mt-1 text-[12.5px] font-medium text-bad">{pxErr[t]}</p>}
                      </td>
                      <td className="py-2 pl-3 text-[13px]">{jump !== null && <span className={cn(Math.abs(jump) > 0.2 ? 'font-medium text-warn' : 'text-ink-2')}>{jump >= 0 ? '+' : '−'}{Math.abs(jump * 100).toFixed(1)}% since last</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4"><Button onClick={savePrices} disabled={changed.length === 0}>Save {changed.length || ''} price{changed.length === 1 ? '' : 's'}</Button></div>
      </Block>

      {pending.length > 0 && (
        <Block title="Payouts to confirm" id="payouts" aside={<Button variant="ghost" size="sm" onClick={confirmAll}>Confirm all</Button>}>
          <p className="mb-3 max-w-[80ch] text-ink-2">These came due since we last looked. Check the amount that actually arrived. A payout counts as received only once confirmed.</p>
          {pending.map(({ f, p }) => (
            <div key={p.id} className="grid grid-cols-[1fr_150px_auto] items-center gap-3 border-t border-line py-2 max-[640px]:grid-cols-1">
              <span><span className="font-medium">{f.name}</span> <span className="text-ink-3">due {formatDate(p.date)}, {accName(f.accountId)}</span></span>
              <input aria-label={`Amount received for ${f.name} on ${formatDate(p.date)}`} inputMode="decimal" className={cn(inputClass, 'py-1.5 tabular-nums')} value={payAmt[p.id] ?? String(p.expected)} onChange={(e) => setPayAmt((d) => ({ ...d, [p.id]: e.target.value }))} />
              <Button size="sm" onClick={() => confirm(f.id, p.id, p.expected, `${f.name} payout`)}>Confirm</Button>
            </div>
          ))}
        </Block>
      )}

      <Block title="Add a buy, sell or dividend" id="trades">
        <div className="max-w-[720px]"><TradeForm data={data} accounts={accounts} submitLabel="Add entry" keepOpen onSubmit={saveTrade} /></div>
        <h3 className="mb-2 mt-8 text-[15px] font-semibold">Recent entries</h3>
        {trades.length === 0 ? <EmptyState title="Nothing logged yet" body="Buys, sells and dividends will show here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-[13.5px]">
              <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-2 font-medium">Date</th><th className="py-2 font-medium">What</th><th className="py-2 font-medium">Account</th><th className="py-2 text-right font-medium">Amount</th><th className="w-[80px]" aria-label="Actions" /></tr></thead>
              <tbody>
                {trades.slice(0, shown).map((t) => {
                  const total = t.type === 'dividend' ? t.amount - t.tax : t.qty * t.price
                  return (
                    <tr key={t.id} className="group h-[var(--row)] border-t border-line hover:bg-hover">
                      <td className="whitespace-nowrap py-1 tabular-nums">{formatDate(t.date)}</td>
                      <td className="py-1"><Cat>{WORD[t.type]}</Cat> <span className="font-medium">{t.ticker}</span>
                        <span className="ml-2 text-[12.5px] text-ink-3">{t.type === 'dividend' ? (t.reinvested ? `reinvested, ${t.qty} shares` : 'paid out') : `${t.qty} at ${formatMoney(t.price, { currency: t.currency })}`}</span></td>
                      <td className="py-1">{accName(t.accountId)} <Person id={t.owner} /></td>
                      <td className="py-1 text-right tabular-nums">{t.type === 'buy' ? '' : t.type === 'sell' ? '' : ''}{formatMoney(total, { currency: t.currency })}
                        {t.currency !== 'CAD' && <span className="block text-[12px] text-ink-3">{formatMoney(total * t.rate)} at entry</span>}</td>
                      <td className="py-1 text-right"><span className="inline-flex gap-0.5 opacity-0 transition-opacity duration-100 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                        <button onClick={() => setEditing(t)} aria-label={`Edit ${label(t)}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-ink"><Pencil size={15} strokeWidth={1.8} /></button>
                        <button onClick={() => removeTrade(t)} aria-label={`Delete ${label(t)}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-bad"><Trash2 size={15} strokeWidth={1.8} /></button></span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {trades.length > shown && <div className="mt-3"><Button variant="ghost" size="sm" onClick={() => setShown((n) => n + 12)}>Show more</Button></div>}
      </Block>

      <Block title="Fixed-term investments" id="fixed" aside={<Segmented<'list' | 'add'> label="Fixed-term view" value={fixedMode} onChange={setFixedMode} options={[{ value: 'list', label: 'All' }, { value: 'add', label: 'Add' }]} />}>
        {fixedMode === 'add' ? (
          <div className="max-w-[720px]"><FixedForm accounts={accounts} data={data} submitLabel="Add investment" keepOpen onSubmit={async (f) => {
            const c = await addFixed(f)
            toast({ message: `Added ${c.name}`, onUndo: () => updateFixed(c.id, { deleted: true }) })
          }} /></div>
        ) : data.fixed.filter((f) => !f.deleted).length === 0 ? <EmptyState title="No fixed-term investments" body="GICs, bonds and similar will show here." /> : (
          <table className="w-full border-collapse text-[13.5px]">
            <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-2 font-medium">Name</th><th className="py-2 text-right font-medium">Amount</th><th className="py-2 text-right font-medium">Rate</th><th className="py-2 font-medium">Matures</th><th className="py-2 text-right font-medium">Payout</th><th className="w-10" aria-label="Delete" /></tr></thead>
            <tbody>
              {data.fixed.filter((f) => !f.deleted).map((f) => (
                <tr key={f.id} className="h-[var(--row)] border-t border-line">
                  <td className="py-1 font-medium">{f.name}<span className="block text-[12px] font-normal text-ink-3">{accName(f.accountId)}, {f.schedule.toLowerCase()}</span></td>
                  <td className="py-1 text-right tabular-nums">{formatMoney(f.amount, { currency: f.currency })}</td>
                  <td className="py-1 text-right tabular-nums">{f.rate}%</td>
                  <td className="py-1">{formatDate(f.maturity)}{!isActive(f, today) && <span className="ml-2 text-ink-3">matured</span>}</td>
                  <td className="py-1 text-right tabular-nums">{formatMoney(expectedPayout(f), { currency: f.currency })}</td>
                  <td className="py-1 text-right"><button aria-label={`Delete ${f.name}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 hover:bg-panel-2 hover:text-bad" onClick={async () => { await updateFixed(f.id, { deleted: true }); toast({ message: `Deleted ${f.name}`, onUndo: () => updateFixed(f.id, { deleted: false }) }) }}><Trash2 size={15} strokeWidth={1.8} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Block>

      <Block title="Other investments" id="other" aside={<Segmented<'list' | 'add'> label="Other investments view" value={otherMode} onChange={setOtherMode} options={[{ value: 'list', label: 'All' }, { value: 'add', label: 'Add' }]} />}>
        {otherMode === 'add' ? (
          <div className="max-w-[720px]"><OtherForm data={data} onSubmit={async (o) => { const c = await addOther(o); toast({ message: `Added ${c.name}` }) }} /></div>
        ) : (
          <table className="w-full border-collapse text-[13.5px]">
            <thead><tr className="text-left text-[12.5px] font-medium text-ink-3"><th className="py-2 font-medium">Name</th><th className="py-2 text-right font-medium">Last value</th><th className="w-[170px] py-2 pl-4 font-medium">New value</th></tr></thead>
            <tbody>
              {data.other.filter((o) => !o.deleted && (!who || o.owner === who)).map((o) => {
                const l = otherLatest(o)
                return (
                  <tr key={o.id} className="border-t border-line align-top">
                    <td className="py-2 font-medium">{o.name} <Person id={o.owner} /></td>
                    <td className="py-2 text-right tabular-nums">{l ? formatMoney(l.value, { currency: o.currency }) : '—'}{l && <span className="block text-[12px] text-ink-3">{formatDate(l.date)}</span>}</td>
                    <td className="py-2 pl-4"><div className="flex gap-2">
                      <input aria-label={`New value for ${o.name}`} inputMode="decimal" autoComplete="off" className={cn(inputClass, 'py-1.5 tabular-nums')} value={otherVals[o.id] ?? ''} onChange={(e) => setOtherVals((v) => ({ ...v, [o.id]: e.target.value }))} />
                      <Button size="sm" disabled={!(num(otherVals[o.id] ?? '') > 0)} onClick={async () => {
                        const vid = await addOtherValue(o.id, { date: today, value: num(otherVals[o.id]), rate: data.latestRates[o.currency] })
                        setOtherVals((v) => ({ ...v, [o.id]: '' }))
                        toast({ message: `Saved value for ${o.name}`, onUndo: () => removeOtherValue(o.id, vid) })
                      }}>Save</Button></div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Block>

      <Block title="Contribution room" id="room" aside={<span className="text-[13px] text-ink-3">From the CRA figures. The app cannot look them up.</span>}>
        <div className="mb-4 grid max-w-[560px] grid-cols-3 gap-4 max-[640px]:grid-cols-1">
          {roomTypes.map((t) => (
            <TextField key={t} label={`${t} yearly limit ($)`} inputMode="decimal" autoComplete="off" value={roomDraft[`lim${t}`] ?? String(data.settings.limits[t])}
              onChange={(e) => setRoomDraft((d) => ({ ...d, [`lim${t}`]: e.target.value }))}
              onBlur={() => commitRoom(`lim${t}`, (n) => ({ limits: { ...data.settings.limits, [t]: n } }), data.settings.limits[t], `${t} limit`)} />
          ))}
        </div>
        <p className="mb-2 text-[13px] text-ink-2">Starting room, as of the date shown, for each person and account type. Leave blank if they have no such account.</p>
        {(['me', 'wife'] as Earner[]).map((o) => (
          <div key={o} className="grid grid-cols-[110px_repeat(3,minmax(0,1fr))] items-end gap-4 border-t border-line py-2 max-[640px]:grid-cols-1">
            <Person id={o} />
            {roomTypes.map((t) => {
              const r = data.settings.room[o][t]
              const key = `room${o}${t}`
              return (
                <TextField key={t} label={`${t} room`} inputMode="decimal" autoComplete="off" hint={r ? `as of ${formatDate(r.asOf)}` : undefined}
                  value={roomDraft[key] ?? (r ? String(r.start) : '')} onChange={(e) => setRoomDraft((d) => ({ ...d, [key]: e.target.value }))}
                  onBlur={() => commitRoom(key, (n) => ({ room: { ...data.settings.room, [o]: { ...data.settings.room[o], [t]: { start: n, asOf: r?.asOf ?? today } } } }), r?.start ?? -1, `${t} room`)} />
              )
            })}
          </div>
        ))}
      </Block>

      <SidePanel open={!!editing} onClose={() => setEditing(null)} title="Edit entry">
        {editing && <TradeForm key={editing.id} data={data} accounts={accounts} initial={editing} submitLabel="Save changes" onSubmit={async (next) => {
          const before = editing
          await updateTrade(before.id, next)
          setEditing(null)
          toast({ message: 'Saved changes to the entry', onUndo: () => updateTrade(before.id, before) })
        }} />}
      </SidePanel>
    </div>
  )
}
