import { addDays, todayISO, weekStart } from '@/lib/dates'
import type { FixedInvestment, InvestData, Price, Trade } from './investTypes'
import { missingPayouts } from '@/lib/investStats'

const rnd = (n: number) => Math.round(n * 100) / 100

export function investSample(): InvestData {
  const today = todayISO()
  const ago = (n: number) => addDays(today, -n)
  const rates = { CAD: 1, USD: 1.38, INR: 0.0163 }
  const securities = [
    { ticker: 'VFV', name: 'Vanguard S&P 500 ETF', currency: 'CAD' as const, kind: 'ETF' as const },
    { ticker: 'XEQT', name: 'iShares Core Equity ETF', currency: 'CAD' as const, kind: 'ETF' as const },
    { ticker: 'AAPL', name: 'Apple', currency: 'USD' as const, kind: 'Stock' as const },
    { ticker: 'MSFT', name: 'Microsoft', currency: 'USD' as const, kind: 'Stock' as const },
    { ticker: 'TCS', name: 'Tata Consultancy Services', currency: 'INR' as const, kind: 'Stock' as const },
  ]
  let n = 1
  const base = { fees: 0, amount: 0, tax: 0, reinvested: false }
  const trade = (t: Omit<Trade, 'id' | 'fees' | 'amount' | 'tax' | 'reinvested' | 'price' | 'qty'> & Partial<Trade>): Trade =>
    ({ id: `t${n++}`, qty: 0, price: 0, ...base, ...t })
  const trades: Trade[] = [
    trade({ date: ago(200), type: 'buy', ticker: 'XEQT', qty: 300, price: 29.8, accountId: 'a5', owner: 'me', currency: 'CAD', rate: 1 }),
    trade({ date: ago(170), type: 'buy', ticker: 'VFV', qty: 100, price: 102, accountId: 'a3', owner: 'me', currency: 'CAD', rate: 1 }),
    trade({ date: ago(150), type: 'buy', ticker: 'XEQT', qty: 200, price: 30.5, accountId: 'a4', owner: 'wife', currency: 'CAD', rate: 1 }),
    trade({ date: ago(220), type: 'buy', ticker: 'AAPL', qty: 20, price: 185, fees: 1, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.35 }),
    trade({ date: ago(180), type: 'buy', ticker: 'MSFT', qty: 5, price: 410, fees: 1, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.36 }),
    trade({ date: ago(140), type: 'buy', ticker: 'TCS', qty: 15, price: 3800, fees: 20, accountId: 'a9', owner: 'me', currency: 'INR', rate: 0.0159 }),
    trade({ date: ago(100), type: 'buy', ticker: 'AAPL', qty: 10, price: 210, fees: 1, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.37 }),
    trade({ date: ago(90), type: 'buy', ticker: 'VFV', qty: 50, price: 108, accountId: 'a3', owner: 'me', currency: 'CAD', rate: 1 }),
    trade({ date: ago(60), type: 'buy', ticker: 'XEQT', qty: 150, price: 31.5, accountId: 'a5', owner: 'me', currency: 'CAD', rate: 1 }),
    trade({ date: ago(45), type: 'dividend', ticker: 'AAPL', amount: 4.8, tax: 0.72, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.38 }),
    trade({ date: ago(35), type: 'dividend', ticker: 'VFV', amount: 85, qty: 0.7, reinvested: true, accountId: 'a3', owner: 'me', currency: 'CAD', rate: 1 }),
    trade({ date: ago(30), type: 'sell', ticker: 'AAPL', qty: 8, price: 230, fees: 1, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.38 }),
    // A loss, followed by a purchase inside 30 days: shows as a superficial loss
    trade({ date: ago(20), type: 'sell', ticker: 'MSFT', qty: 5, price: 380, fees: 1, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.38 }),
    trade({ date: ago(5), type: 'buy', ticker: 'MSFT', qty: 2, price: 385, fees: 1, accountId: 'a9', owner: 'me', currency: 'USD', rate: 1.38 }),
  ]
  const end: Record<string, number> = { VFV: 118, XEQT: 34, AAPL: 228, MSFT: 392, TCS: 4100 }
  const prices: Price[] = []
  let pid = 1
  for (const sec of securities) {
    for (let w = 26; w >= 0; w--) {
      const date = w === 0 ? today : addDays(weekStart(today), -7 * w + 6)
      if (date > today) continue
      const drift = 1 - w * 0.004 + Math.sin(w * 1.3 + sec.ticker.length) * 0.02
      prices.push({ id: `p${pid++}`, ticker: sec.ticker, date, price: rnd(end[sec.ticker] * drift), rate: rates[sec.currency] })
    }
  }
  const fixedBase: Omit<FixedInvestment, 'payouts' | 'lastGenerated'>[] = [
    { id: 'f1', name: '1-year GIC', accountId: 'a3', owner: 'me', currency: 'CAD', amount: 5000, start: addDays(today, -250), maturity: addDays(today, 115), rate: 4.5, schedule: 'Every 3 months', rateToCad: 1 },
    { id: 'f2', name: '5-year GIC', accountId: 'a5', owner: 'me', currency: 'CAD', amount: 8000, start: addDays(today, -400), maturity: addDays(today, 1400), rate: 4.1, schedule: 'Yearly', rateToCad: 1 },
  ]
  const fixed = fixedBase.map((f): FixedInvestment => {
    const full = { ...f, payouts: [], lastGenerated: today } as FixedInvestment
    const all = missingPayouts(full, today)
    // Older payouts are confirmed, the most recent one is pending
    full.payouts = all.map((p, i) => (i < all.length - 1 ? { ...p, status: 'confirmed' as const, received: p.expected } : p))
    if (all.length === 1) full.payouts = [{ ...all[0], status: 'pending' }]
    return full
  })
  return {
    securities, trades, prices, fixed, latestRates: rates,
    other: [{
      id: 'o1', name: 'Employer pension (DC)', owner: 'wife', currency: 'CAD', putIn: 13200,
      values: [{ id: 'ov1', date: addDays(today, -70), value: 14100, rate: 1 }, { id: 'ov2', date: addDays(today, -35), value: 14650, rate: 1 }, { id: 'ov3', date: addDays(today, -7), value: 15200, rate: 1 }],
    }],
    settings: {
      limits: { TFSA: 7000, RRSP: 33810, FHSA: 8000 },
      room: { me: { TFSA: { start: 21000, asOf: `${today.slice(0, 4)}-01-01` }, RRSP: { start: 31000, asOf: `${today.slice(0, 4)}-01-01` } }, wife: { FHSA: { start: 8000, asOf: `${today.slice(0, 4)}-01-01` } } },
    },
  }
}
