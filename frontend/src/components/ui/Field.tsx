import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const inputClass =
  'w-full rounded-md border border-line-strong bg-bg px-[11px] py-2 text-[14px] text-ink placeholder:text-ink-3 ' +
  'outline-none transition-[border-color,box-shadow] duration-100 ' +
  'focus:border-role focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--role)_22%,transparent)] ' +
  'aria-[invalid=true]:border-bad disabled:opacity-45'

interface FieldProps {
  label: string
  hint?: string
  error?: string
  className?: string
  children: (a: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
}

/** Label above (13px, 500, ink-2), helper in ink-3, error in bad. Wires aria-describedby. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId()
  const msgId = `${id}-msg`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-2">{label}</label>
      {children({ id, describedBy: error || hint ? msgId : undefined, invalid: !!error })}
      {error ? (
        <p id={msgId} className="text-[12.5px] font-medium text-bad">{error}</p>
      ) : hint ? (
        <p id={msgId} className="text-[12.5px] text-ink-3">{hint}</p>
      ) : null}
    </div>
  )
}

type TextProps = ComponentProps<'input'> & { label: string; hint?: string; error?: string; inputClassName?: string }

export function TextField({ label, hint, error, className, inputClassName, ...rest }: TextProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <input id={id} className={cn(inputClass, inputClassName)} aria-describedby={describedBy} aria-invalid={invalid || undefined} {...rest} />
      )}
    </Field>
  )
}

/** Amount field: decimal keypad, no autocomplete, tabular figures (section 14.1). */
export function AmountField(props: Omit<TextProps, 'inputMode' | 'autoComplete'>) {
  return <TextField inputMode="decimal" autoComplete="off" {...props} inputClassName={cn('tabular-nums', props.inputClassName)} />
}

type SelectProps = ComponentProps<'select'> & { label: string; hint?: string; error?: string }

export function SelectField({ label, hint, error, className, children, ...rest }: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {({ id, describedBy, invalid }) => (
        <select id={id} className={inputClass} aria-describedby={describedBy} aria-invalid={invalid || undefined} {...rest}>
          {children}
        </select>
      )}
    </Field>
  )
}
