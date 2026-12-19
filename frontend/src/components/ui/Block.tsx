import type { ReactNode } from 'react'

/** A page block: hairline top border, block gap above, h2 heading (design_system 10.2). */
export function Block({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section aria-labelledby={id} className="mt-[var(--gap)] border-t border-line pt-[var(--padc)] first:mt-0">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id={id} className="text-[18px] font-semibold leading-normal tracking-[-0.01em]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
