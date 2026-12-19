import { useSyncExternalStore } from 'react'
import { todayISO } from '@/lib/dates'
import { missingPayouts } from '@/lib/investStats'
import { investSample } from './investSample'
import type { FixedInvestment, InvestData, OtherInvestment, Price, Security, Trade } from './investTypes'

// In-memory store with the same async shape as the future API.
let state: InvestData = investSample()
let nextId = 50000
const listeners = new Set<() => void>()
const set = (next: InvestData) => { state = next; listeners.forEach((l) => l()) }
const tick = () => new Promise((r) => setTimeout(r, 0))
const id = (p: string) => `${p}${nextId++}`

export function useInvestData() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
}

export async function addTrade(t: Omit<Trade, 'id'>) {
  await tick()
  const created: Trade = { ...t, id: id('t') }
  set({ ...state, trades: [...state.trades, created] })
  return created
}
export async function updateTrade(tid: string, patch: Partial<Trade>) {
  await tick()
  set({ ...state, trades: state.trades.map((t) => (t.id === tid ? { ...t, ...patch } : t)) })
}
export const deleteTrade = (tid: string) => updateTrade(tid, { deleted: true })
export const restoreTrade = (tid: string) => updateTrade(tid, { deleted: false })

export async function addSecurity(s: Security) {
  await tick()
  if (state.securities.some((x) => x.ticker === s.ticker)) return
  set({ ...state, securities: [...state.securities, s] })
}

export async function addPrices(ps: Omit<Price, 'id'>[]) {
  await tick()
  const created = ps.map((p) => ({ ...p, id: id('p') }))
  set({ ...state, prices: [...state.prices, ...created] })
  return created
}
export async function removePrices(ids: string[]) {
  await tick()
  set({ ...state, prices: state.prices.filter((p) => !ids.includes(p.id)) })
}

export async function addFixed(f: Omit<FixedInvestment, 'id' | 'payouts' | 'lastGenerated'>) {
  await tick()
  const created: FixedInvestment = { ...f, id: id('f'), payouts: [], lastGenerated: todayISO() }
  created.payouts = missingPayouts(created, todayISO())
  set({ ...state, fixed: [...state.fixed, created] })
  return created
}
export async function updateFixed(fid: string, patch: Partial<FixedInvestment>) {
  await tick()
  set({ ...state, fixed: state.fixed.map((f) => (f.id === fid ? { ...f, ...patch } : f)) })
}
export async function confirmPayout(fid: string, pid: string, received: number) {
  await tick()
  set({ ...state, fixed: state.fixed.map((f) => (f.id === fid ? { ...f, payouts: f.payouts.map((p) => (p.id === pid ? { ...p, status: 'confirmed', received } : p)) } : f)) })
}
export async function unconfirmPayout(fid: string, pid: string) {
  await tick()
  set({ ...state, fixed: state.fixed.map((f) => (f.id === fid ? { ...f, payouts: f.payouts.map((p) => (p.id === pid ? { ...p, status: 'pending', received: undefined } : p)) } : f)) })
}

export async function addOther(o: Omit<OtherInvestment, 'id' | 'values'> & { value: number; date: string; rate: number }) {
  await tick()
  const { value, date, rate, ...rest } = o
  const created: OtherInvestment = { ...rest, id: id('o'), values: [{ id: id('ov'), date, value, rate }] }
  set({ ...state, other: [...state.other, created] })
  return created
}
export async function addOtherValue(oid: string, v: { date: string; value: number; rate: number }) {
  await tick()
  const vid = id('ov')
  set({ ...state, other: state.other.map((o) => (o.id === oid ? { ...o, values: [...o.values, { ...v, id: vid }] } : o)) })
  return vid
}
export async function removeOtherValue(oid: string, vid: string) {
  await tick()
  set({ ...state, other: state.other.map((o) => (o.id === oid ? { ...o, values: o.values.map((x) => (x.id === vid ? { ...x, deleted: true } : x)) } : o)) })
}
export async function updateOther(oid: string, patch: Partial<OtherInvestment>) {
  await tick()
  set({ ...state, other: state.other.map((o) => (o.id === oid ? { ...o, ...patch } : o)) })
}

export async function saveSettings(patch: Partial<InvestData['settings']>) {
  await tick()
  set({ ...state, settings: { ...state.settings, ...patch } })
}

/** When the app opens: create a pending entry for every payout date since it was last opened. */
export async function syncPayouts(today: string) {
  await tick()
  let changed = false
  const fixed = state.fixed.map((f) => {
    if (f.deleted) return f
    const add = missingPayouts(f, today)
    if (!add.length) return f
    changed = true
    return { ...f, payouts: [...f.payouts, ...add], lastGenerated: today }
  })
  if (changed) set({ ...state, fixed })
}
