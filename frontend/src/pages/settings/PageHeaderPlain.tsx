import { Link } from 'react-router-dom'
import { Settings } from 'lucide-react'

export function PageHeaderPlain({ title, sentence }: { title: string; sentence: string }) {
  return (
    <>
      <p className="mb-2.5 text-[13px] text-ink-3"><Link to="/summary" className="hover:text-ink-2">Wani</Link> / {title}</p>
      <div className="flex items-center gap-3.5">
        <span className="grid size-[46px] place-items-center rounded-[10px] border border-line-strong bg-panel-2">
          <Settings size={24} strokeWidth={1.8} aria-hidden />
        </span>
        <h1 className="text-[38px] font-bold leading-[1.1] tracking-[-0.025em]">{title}</h1>
      </div>
      <p className="mt-3 max-w-[62ch] text-[15px] text-ink-2">{sentence}</p>
    </>
  )
}
