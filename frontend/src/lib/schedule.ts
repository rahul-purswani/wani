import type { Schedule } from '@/api/incomeTypes'
import { addDays, addMonths, daysBetween, daysInMonth } from './dates'

const endOfMonth = (iso: string) => iso.slice(0, 8) + String(daysInMonth(iso)).padStart(2, '0')

/** Pay dates between from and to (inclusive) for a schedule anchored on a known pay date. */
export function payDates(schedule: Schedule, anchor: string, from: string, to: string): string[] {
  const out: string[] = []
  if (schedule === 'weekly' || schedule === 'biweekly') {
    const step = schedule === 'weekly' ? 7 : 14
    const off = ((daysBetween(anchor, from) % step) + step) % step
    for (let d = off === 0 ? from : addDays(from, step - off); d <= to; d = addDays(d, step)) out.push(d)
  } else if (schedule === 'semimonthly') {
    for (let m = from.slice(0, 7) + '-01'; m <= to; m = addMonths(m, 1)) {
      for (const d of [m.slice(0, 8) + '15', endOfMonth(m)]) if (d >= from && d <= to) out.push(d)
    }
  } else {
    const day = Number(anchor.slice(8, 10))
    for (let m = from.slice(0, 7) + '-01'; m <= to; m = addMonths(m, 1)) {
      const d = m.slice(0, 8) + String(Math.min(day, daysInMonth(m))).padStart(2, '0')
      if (d >= from && d <= to) out.push(d)
    }
  }
  return out
}

/** The pay period that ends the day of (or before) a pay date. Good enough for prefilling. */
export function periodFor(schedule: Schedule, payDate: string): { start: string; end: string } {
  switch (schedule) {
    case 'weekly': return { start: addDays(payDate, -6), end: payDate }
    case 'biweekly': return { start: addDays(payDate, -13), end: payDate }
    case 'semimonthly': return payDate.slice(8) === '15'
      ? { start: payDate.slice(0, 8) + '01', end: payDate }
      : { start: payDate.slice(0, 8) + '16', end: payDate }
    case 'monthly': return { start: payDate.slice(0, 8) + '01', end: payDate }
  }
}

export const SCHEDULE_LABEL: Record<Schedule, string> = {
  weekly: 'Every week', biweekly: 'Every two weeks', semimonthly: 'Twice a month', monthly: 'Monthly',
}
export const PAYS_PER_YEAR: Record<Schedule, number> = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 }
