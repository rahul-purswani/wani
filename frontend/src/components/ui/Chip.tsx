import type { ButtonHTMLAttributes, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/** Filter chip. Pressed: ink fill with bg text. */
export function Chip({ pressed, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean }) {
  return (
    <button
      aria-pressed={pressed}
      className={cn(
        'cursor-pointer touch-manipulation rounded-sm border border-line px-2.5 py-[3px] text-[13px] transition-colors',
        pressed ? 'border-ink bg-ink text-bg' : 'bg-transparent text-ink hover:bg-hover',
        className,
      )}
      {...rest}
    />
  )
}

/** Category label: neutral chip, never coloured (section 4.7). */
export function Cat({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn('inline-block rounded-sm bg-panel-2 px-2 py-px text-[12.5px] font-medium', className)} {...rest} />
}
