// Number, date and currency formats (design_system.md section 7). Always Intl, never hand-built.
const LOCALE = 'en-CA'
const MINUS = '\u2212'

export type Currency = 'CAD' | 'USD' | 'INR'

const symbolOnly: Record<Currency, string> = { CAD: '$', USD: 'US$', INR: '₹' }

function plain(abs: number, decimals: number) {
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs)
}

/** Amount with its own symbol. CAD is `$`, USD `US$`, INR `₹`. Negative uses a real minus sign. */
export function formatMoney(
  value: number,
  opts: { currency?: Currency; decimals?: number; signed?: boolean } = {},
) {
  const { currency = 'CAD', signed = false } = opts
  const decimals = opts.decimals ?? (currency === 'INR' ? 0 : 2)
  const rounded = Number(value.toFixed(decimals))
  const sign = rounded < 0 ? MINUS : signed && rounded > 0 ? '+' : ''
  return `${sign}${symbolOnly[currency]}${plain(Math.abs(rounded), decimals)}`
}

/** Hero numbers: 0 decimals once the value is over $1,000. */
export function formatHero(value: number, currency: Currency = 'CAD') {
  const decimals = Math.abs(value) > 1000 ? 0 : 2
  return formatMoney(value, { currency, decimals })
}

export function formatRate(rate: number) {
  return `rate ${rate.toFixed(4)}`
}

/** 0 decimals, 1 only when under 10%. Input is a fraction (0.62 -> 62%). */
export function formatPercent(fraction: number) {
  const pct = fraction * 100
  const decimals = Math.abs(pct) < 10 && !Number.isInteger(pct) ? 1 : 0
  const s = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(pct))
  return `${pct < 0 ? MINUS : ''}${s}%`
}

/** `Dec 14` this year, `Dec 14, 2025` other years. Accepts a Date or an ISO date string (YYYY-MM-DD). */
export function formatDate(input: Date | string, now = new Date()) {
  const d = typeof input === 'string' ? parseISODate(input) : input
  const sameYear = d.getFullYear() === now.getFullYear()
  return new Intl.DateTimeFormat(LOCALE, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(d)
}

/** Parse YYYY-MM-DD as a local date (new Date('2026-12-14') would be UTC and can shift a day). */
export function parseISODate(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISODate(d: Date) {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export function formatPace(day: number, daysInMonth: number) {
  return `day ${day} of ${daysInMonth}`
}
