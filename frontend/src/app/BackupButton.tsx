import { Check, DatabaseBackup } from 'lucide-react'
import { useState } from 'react'
import { Banner } from '@/components/ui/Banner'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

type State = { s: 'idle' } | { s: 'working' } | { s: 'done'; at: number } | { s: 'failed' }

function ago(at: number) {
  const m = Math.floor((Date.now() - at) / 60000)
  return m < 1 ? 'just now' : `${m} min ago`
}

/** Back up now: idle, working, done ("Backed up 2 min ago"), failed (error style plus a banner).
 *  TODO: call the backend backup endpoint. Until it exists this only simulates success. */
export function BackupButton({ rail = false }: { rail?: boolean }) {
  const [state, setState] = useState<State>({ s: 'idle' })
  const run = async () => {
    setState({ s: 'working' })
    await new Promise((r) => setTimeout(r, 900))
    setState({ s: 'done', at: Date.now() })
  }
  return (
    <div className="flex flex-col gap-2">
      {state.s === 'failed' && (
        <Banner status="bad">Backup didn't finish. Check that the backup drive is connected, then try again.</Banner>
      )}
      <Button
        variant={state.s === 'failed' ? 'danger' : 'ghost'}
        size="sm" loading={state.s === 'working'} onClick={run}
        className={cn('w-full gap-2 px-2.5 py-1.5', rail ? 'justify-center' : 'justify-start')}
        title="Back up now"
      >
        {state.s === 'done' ? <Check size={17} strokeWidth={2} className="text-good" /> : <DatabaseBackup size={17} strokeWidth={1.8} />}
        <span className={rail ? 'sr-only' : undefined}>
          {state.s === 'done' ? `Backed up ${ago(state.at)}` : state.s === 'failed' ? 'Try backup again' : 'Back up now'}
        </span>
      </Button>
    </div>
  )
}
