import { useId } from 'react'
import { cn } from '@/lib/utils'

interface Props<T extends string> {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}

/** Segmented control (theme, density): panel-2 track, 8px radius, active item gets the small shadow. */
export function Segmented<T extends string>({ label, value, onChange, options }: Props<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-0.5 rounded-lg bg-panel-2 p-[3px]">
      {options.map((o) => (
        <label key={o.value} className="relative">
          <input
            type="radio" name={name} value={o.value} checked={value === o.value}
            onChange={() => onChange(o.value)} className="peer sr-only"
          />
          <span
            className={cn(
              'block cursor-pointer rounded-md px-3 py-1 text-[13px] font-medium text-ink-2 transition-colors',
              'peer-checked:bg-bg peer-checked:text-ink peer-checked:shadow-[var(--shadow-seg)]',
              'peer-focus-visible:outline-2 peer-focus-visible:outline-role peer-focus-visible:outline-offset-2 peer-focus-visible:outline',
            )}
          >
            {o.label}
          </span>
        </label>
      ))}
    </div>
  )
}
