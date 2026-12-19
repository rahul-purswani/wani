import { cn } from '@/lib/utils'

/** Skeleton block matching the final layout. Shimmer is off under reduced motion (base CSS). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('sk rounded-md', className)} />
}
