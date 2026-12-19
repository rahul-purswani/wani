import { useSyncExternalStore } from 'react'
import { sampleData } from './sample'
import type { Expense, ExpenseData } from './types'

// In-memory store with the same async shape the real API will have. Swap the bodies for fetch('/api/expenses...') later.
let state: ExpenseData = sampleData()
let nextId = 10000
const listeners = new Set<() => void>()
const set = (next: ExpenseData) => { state = next; listeners.forEach((l) => l()) }
const delay = () => new Promise((r) => setTimeout(r, 0))

export function useExpenseData() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => state,
  )
}

export type NewExpense = Omit<Expense, 'id' | 'status' | 'deleted'> & { status?: Expense['status'] }

export async function addExpense(e: NewExpense): Promise<Expense> {
  await delay()
  const created: Expense = { status: 'confirmed', ...e, id: `e${nextId++}` }
  set({ ...state, expenses: [created, ...state.expenses] })
  return created
}
export async function updateExpense(id: string, patch: Partial<Expense>) {
  await delay()
  set({ ...state, expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) })
}
/** Deleting hides the row (Data Model: `deleted` column). Undo clears the flag. */
export const deleteExpense = (id: string) => updateExpense(id, { deleted: true })
export const restoreExpense = (id: string) => updateExpense(id, { deleted: false })
export const setStatus = (ids: string[], status: Expense['status']) =>
  delay().then(() => set({ ...state, expenses: state.expenses.map((e) => (ids.includes(e.id) ? { ...e, status } : e)) }))

/** Monthly budget for one subcategory (Data Model: budget.csv). One budget applies to every month for now. */
export async function setBudget(subcategory: string, amount: number) {
  await delay()
  set({ ...state, settings: { ...state.settings, budget: { ...state.settings.budget, [subcategory]: amount } } })
}
