import { EmptyState } from '@/components/ui/EmptyState'
import { PageFrame } from '@/app/PageFrame'
import type { AreaKey } from '@/lib/areas'

/** Temporary body for pages not built yet. Each page replaces this with its own Log and Analyze. */
export function ComingSoon({ area, sentence, noTabs }: { area: AreaKey; sentence: string; noTabs?: boolean }) {
  return (
    <PageFrame area={area} sentence={sentence} noTabs={noTabs}>
      {(tab) => (
        <EmptyState
          title={noTabs ? 'This page is not built yet' : `${tab === 'log' ? 'Log' : 'Analyze'} is not built yet`}
          body="It will fill in as the page gets built."
        />
      )}
    </PageFrame>
  )
}
