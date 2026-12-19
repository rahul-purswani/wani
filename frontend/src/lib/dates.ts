import { parseISODate, toISODate } from './format'

export function addDays(iso: string, n: number) {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}
export function addMonths(iso: string, n: number) {
  const d = parseISODate(iso)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toISODate(d)
}
export function daysBetween(a: string, b: string) {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86400000)
}
export function monthKey(iso: string) { return iso.slice(0, 7) }
export function daysInMonth(iso: string) {
  const d = parseISODate(iso)
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}
/** Monday of the week containing iso (weeks run Mon to Sun, matching the weekend habit). */
export function weekStart(iso: string) {
  const d = parseISODate(iso)
  const back = (d.getDay() + 6) % 7
  return addDays(iso, -back)
}
export function todayISO() { return toISODate(new Date()) }
