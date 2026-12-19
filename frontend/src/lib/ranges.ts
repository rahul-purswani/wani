import { addDays, addMonths, daysBetween } from './dates'

export type RangeKey = '7d' | '14d' | '30d' | '3m' | '6m' | 'fy' | 'ly'
export const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7d', label: 'Last week' },
  { key: '14d', label: 'Last 2 weeks' },
  { key: '30d', label: 'Last month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: 'fy', label: 'This financial year' },
  { key: 'ly', label: 'Last year' },
]

export interface Span { start: string; end: string }

/** Trailing windows ending today. Financial year = calendar year (High level Idea). */
export function spanFor(key: RangeKey, today: string): Span {
  const year = Number(today.slice(0, 4))
  switch (key) {
    case '7d': return { start: addDays(today, -6), end: today }
    case '14d': return { start: addDays(today, -13), end: today }
    case '30d': return { start: addDays(today, -29), end: today }
    case '3m': return { start: addDays(addMonths(today, -3), 1), end: today }
    case '6m': return { start: addDays(addMonths(today, -6), 1), end: today }
    case 'fy': return { start: `${year}-01-01`, end: today }
    case 'ly': return { start: `${year - 1}-01-01`, end: `${year - 1}-12-31` }
  }
}

/** The period of the same length right before this one. */
export function previousSpan(span: Span, key: RangeKey): Span {
  if (key === 'ly') {
    const y = Number(span.start.slice(0, 4)) - 1
    return { start: `${y}-01-01`, end: `${y}-12-31` }
  }
  if (key === 'fy') {
    const y = Number(span.start.slice(0, 4)) - 1
    return { start: `${y}-01-01`, end: `${y}${span.end.slice(4)}` }
  }
  const len = daysBetween(span.start, span.end) + 1
  const end = addDays(span.start, -1)
  return { start: addDays(end, -(len - 1)), end }
}

export function spanDays(s: Span) { return daysBetween(s.start, s.end) + 1 }
export function inSpan(date: string, s: Span) { return date >= s.start && date <= s.end }
