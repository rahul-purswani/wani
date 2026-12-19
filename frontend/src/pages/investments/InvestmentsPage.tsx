import { Plus, TrendingUp, Wallet } from 'lucide-react'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { syncPayouts, useInvestData } from '@/api/invest'
import { useSavingsData } from '@/api/savings'
import { PageFrame } from '@/app/PageFrame'
import { Chip } from '@/components/ui/Chip'
import { Person } from '@/components/ui/Person'
import { Tile } from '@/components/ui/Tile'
import { AREAS } from '@/lib/areas'
import { monthKey, todayISO } from '@/lib/dates'
import { formatMoney } from '@/lib/format'
import { compute, isActive, live, otherLatest, otherValueCad } from '@/lib/investStats'
import { AnalyzeTab } from './AnalyzeTab'
import { LogTab } from './LogTab'

export default function InvestmentsPage() {
  const data = useInvestData()
  const { accounts } = useSavingsData()
  const [params, setParams] = useSearchParams()
  const who = params.get('who')
  const today = todayISO()
  const hue = AREAS.investments.hue

  // Opening the app creates a pending entry for every payout date since we last looked
  useEffect(() => { syncPayouts(today) }, [today])

  const { holdings } = compute(data, accounts, today)
  const hs = holdings.filter((h) => !who || h.owner === who)
  const fx = data.fixed.filter((f) => !f.deleted && isActive(f, today) && (!who || f.owner === who))
  const ot = data.other.filter((o) => !o.deleted && (!who || o.owner === who))
  const value = hs.reduce((a, h) => a + h.valueCad, 0) + fx.reduce((a, f) => a + f.amount * data.latestRates[f.currency], 0) + ot.reduce((a, o) => a + otherValueCad(data, o), 0)
  const putIn = hs.reduce((a, h) => a + h.costCad, 0) + fx.reduce((a, f) => a + f.amount * f.rateToCad, 0) + ot.reduce((a, o) => a + o.putIn * (otherLatest(o)?.rate ?? 1), 0)
  const gain = value - putIn
  const monthStart = `${monthKey(today)}-01`
  const putThisMonth = live(data.trades).filter((t) => (t.type === 'buy') && t.date >= monthStart && (!who || t.owner === who)).reduce((a, t) => a + (t.qty * t.price + t.fees) * t.rate, 0)
  const pendingCount = data.fixed.filter((f) => !f.deleted).reduce((a, f) => a + f.payouts.filter((p) => p.status === 'pending').length, 0)
  const setWho = (w: string | null) => setParams((p) => { const n = new URLSearchParams(p); if (w) n.set('who', w); else n.delete('who'); n.delete('acct'); return n }, { replace: true })

  return (
    <PageFrame
      area="investments"
      sentence="What we hold, what we put in, and how it has done."
      tiles={
        <>
          <Tile to="/investments?tab=analyze" icon={Wallet} hue={hue} label="Total value" value={formatMoney(value, { decimals: 0 })} note={`${formatMoney(gain, { decimals: 0, signed: true })} gain`} />
          <Tile to="/investments?tab=log" icon={Plus} hue={hue} label="Put in" value={formatMoney(putIn, { decimals: 0 })} note={putThisMonth ? `${formatMoney(putThisMonth, { decimals: 0 })} bought this month` : 'Nothing bought this month'} />
          <Tile to="/investments?tab=analyze" icon={TrendingUp} hue={hue} label="Return" value={putIn > 0 ? `${gain >= 0 ? '+' : '−'}${Math.abs((gain / putIn) * 100).toFixed(1)}%` : '—'} note="Since start, not yearly" />
        </>
      }
      says={<>We have <b>{formatMoney(value, { decimals: 0 })}</b> invested, {gain >= 0 ? 'up' : 'down'} {formatMoney(Math.abs(gain), { decimals: 0 })} from what we put in.{pendingCount > 0 && <> {pendingCount} payout{pendingCount === 1 ? '' : 's'} waiting to be confirmed.</>}</>}
    >
      {(tab) => (
        <>
          <div role="group" aria-label="Whose investments" className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-ink-2">Show</span>
            <Chip pressed={!who} onClick={() => setWho(null)}>Everyone</Chip>
            {(['me', 'wife'] as const).map((id) => <Chip key={id} pressed={who === id} onClick={() => setWho(id)}><Person id={id} /></Chip>)}
          </div>
          {tab === 'log' ? <LogTab data={data} accounts={accounts} /> : <AnalyzeTab data={data} accounts={accounts} />}
        </>
      )}
    </PageFrame>
  )
}
