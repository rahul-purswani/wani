import { useSyncExternalStore } from 'react'
import { incomeSample } from './incomeSample'
import type { IncomeData, OtherIncome, Paycheque, PaychequeTemplate } from './incomeTypes'

// In-memory store, same async shape as the future API (see api/expenses.ts).
let state: IncomeData = incomeSample()
let nextId = 20000
const listeners = new Set<() => void>()
const set = (next: IncomeData) => { state = next; listeners.forEach((l) => l()) }
const tick = () => new Promise((r) => setTimeout(r, 0))

export function useIncomeData() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
}

export type NewPaycheque = Omit<Paycheque, 'id' | 'deleted' | 'status'> & { status?: Paycheque['status'] }
export type NewOther = Omit<OtherIncome, 'id' | 'deleted'>

export async function addPaycheque(p: NewPaycheque) {
  await tick()
  const created: Paycheque = { status: 'confirmed', ...p, id: `pc${nextId++}` }
  set({ ...state, paycheques: [created, ...state.paycheques] })
  return created
}
/** A paycheque and its lines are always changed together. */
export async function updatePaycheque(id: string, patch: Partial<Paycheque>) {
  await tick()
  set({ ...state, paycheques: state.paycheques.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
}
export const deletePaycheque = (id: string) => updatePaycheque(id, { deleted: true })
export const restorePaycheque = (id: string) => updatePaycheque(id, { deleted: false })
export async function setPaychequeStatus(ids: string[], status: Paycheque['status']) {
  await tick()
  set({ ...state, paycheques: state.paycheques.map((p) => (ids.includes(p.id) ? { ...p, status } : p)) })
}

export async function addOther(o: NewOther) {
  await tick()
  const created: OtherIncome = { ...o, id: `oi${nextId++}` }
  set({ ...state, other: [created, ...state.other] })
  return created
}
export async function updateOther(id: string, patch: Partial<OtherIncome>) {
  await tick()
  set({ ...state, other: state.other.map((o) => (o.id === id ? { ...o, ...patch } : o)) })
}
export const deleteOther = (id: string) => updateOther(id, { deleted: true })
export const restoreOther = (id: string) => updateOther(id, { deleted: false })

export async function saveTemplate(t: PaychequeTemplate) {
  await tick()
  set({ ...state, templates: state.templates.map((x) => (x.who === t.who ? t : x)) })
}
