import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const button = cva(
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold touch-manipulation cursor-pointer select-none ' +
    'transition-[filter,transform,background-color] duration-100 disabled:opacity-45 disabled:cursor-not-allowed ' +
    'active:translate-y-px',
  {
    variants: {
      variant: {
        primary: 'bg-role text-role-ink hover:brightness-[1.08] active:brightness-[.92]',
        ghost: 'border border-line-strong bg-transparent text-ink font-medium hover:bg-hover',
        danger: 'bg-bad text-white dark:text-[#111] hover:brightness-[1.08] active:brightness-[.92]',
      },
      size: {
        md: 'px-4 py-2 text-[14px]',
        sm: 'px-2.5 py-[3px] text-[12.5px]',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

interface Props extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  loading?: boolean
}

export function Button({ variant, size, loading, className, children, disabled, ...rest }: Props) {
  return (
    <button
      className={cn(button({ variant, size }), 'relative', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {/* Keep width fixed while loading: the label stays, invisible */}
      <span className={cn('inline-flex items-center gap-2', loading && 'invisible')}>{children}</span>
      {loading && <Loader2 size={14} className="absolute animate-spin" aria-label="Working" />}
    </button>
  )
}
