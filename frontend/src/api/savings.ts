import { useMemo, useSyncExternalStore } from 'react'
import { todayISO } from '@/lib/dates'
import { investedByAccount } from '@/lib/investStats'
import { useInvestData } from './invest'
import { savingsSample } from './savingsSample'
import type { Account, BalanceEntry, Move, SavingsData } from './savingsTypes'

// In-memory store, same async shape as the future API (see api/expenses.ts).
let state: SavingsData = savingsSample()
let nextId = 30000
const listeners = new Set<() => void>()
const set = (next: SavingsData) => { state = next; listeners.forEach((l) => l()) }
const tick = () => new Promise((r) => setTimeout(r, 0))

export function useSavingsData(): SavingsData {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
  const inv = useInvestData()
  // The invested part of each account comes from the Investments page
  return useMemo(() => ({ ...s, latestRates: inv.latestRates, investedCad: investedByAccount(inv, todayISO()) }), [s, inv])
}

export async function addAccount(a: Omit<Account, 'id'>) {
  await tick()
  const created: Account = { ...a, id: `a${nextId++}` }
  set({ ...state, accounts: [...state.accounts, created] })
  return created
}
export async function updateAccount(id: string, patch: Partial<Account>) {
  await tick()
  set({ ...state, accounts: state.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) })
}

export async function addBalance(e: Omit<BalanceEntry, 'id'>) {
  await tick()
  const created: BalanceEntry = { ...e, id: `b${nextId++}` }
  set({ ...state, balances: [...state.balances, created] })
  return created
}
export async function updateBalance(id: string, patch: Partial<BalanceEntry>) {
  await tick()
  set({ ...state, balances: state.balances.map((b) => (b.id === id ? { ...b, ...patch } : b)) })
}

export async function addMove(m: Omit<Move, 'id'>) {
  await tick()
  const created: Move = { ...m, id: `m${nextId++}` }
  set({ ...state, moves: [created, ...state.moves] })
  return created
}
export async function updateMove(id: string, patch: Partial<Move>) {
  await tick()
  set({ ...state, moves: state.moves.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
}
export const deleteMove = (id: string) => updateMove(id, { deleted: true })
export const restoreMove = (id: string) => updateMove(id, { deleted: false })

export async function saveSettings(patch: Partial<SavingsData['settings']>) {
  await tick()
  set({ ...state, settings: { ...state.settings, ...patch } })
}
