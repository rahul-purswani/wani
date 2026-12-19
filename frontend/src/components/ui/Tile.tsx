import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CSSProperties, ReactNode } from 'react'

interface Props {
  label: string
  value: ReactNode
  note?: ReactNode
  icon: LucideIcon
  /** Area hue as a CSS colour, e.g. AREAS.income.hue */
  hue: string
  to: string
}

/** Key-number tile: tinted, a link to the detail, "›" slides in on hover. Text on a tint is always ink. */
export function Tile({ label, value, note, icon: Icon, hue, to }: Props) {
  return (
    <Link
      to={to}
      style={{ '--h': hue } as CSSProperties}
      className="tile group relative block rounded-md border border-[color-mix(in_srgb,var(--h)_var(--tint-line),transparent)] bg-[color-mix(in_srgb,var(--h)_var(--tint),var(--bg))] px-4 py-3.5 text-inherit no-underline transition-[border-color] duration-100 hover:border-[var(--h)] touch-manipulation"
    >
      <span className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
        <Icon size={16} strokeWidth={2} className="text-[var(--h)]" aria-hidden />
        {label}
      </span>
      {/* Hero numbers are proportional, lining: never tabular (section 5.2) */}
      <span className="my-[2px] mt-1.5 block text-[29px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink [font-variant-numeric:lining-nums_proportional-nums]">
        {value}
      </span>
      {note && <span className="block text-[12.5px] text-ink-2">{note}</span>}
      <span aria-hidden className="absolute right-3.5 top-3 translate-x-[-4px] text-lg leading-none text-[var(--h)] opacity-0 transition-[opacity,transform] duration-100 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">›</span>
    </Link>
  )
}
