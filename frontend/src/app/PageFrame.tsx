import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageTabs, useTab, type TabKey } from '@/components/ui/Tabs'
import { AREAS, type AreaKey } from '@/lib/areas'

interface Props {
  area: AreaKey
  /** One plain sentence under the title (62ch max) */
  sentence: string
  /** Key numbers strip: 3 or 4 <Tile>s */
  tiles?: ReactNode
  /** Computed "what this says" sentence */
  says?: ReactNode
  /** Render the tab content; `tab` is the active tab */
  children: (tab: TabKey) => ReactNode
  /** Summary has no Log tab */
  noTabs?: boolean
}

/** Every page, top to bottom (design_system.md 10.2). Sets data-page so --role follows the area. */
export function PageFrame({ area, sentence, tiles, says, children, noTabs }: Props) {
  const a = AREAS[area]
  const Icon = a.icon
  const [tab, setTab] = useTab()
  return (
    <div data-page={area} className="mx-auto w-full max-w-[1120px] px-[clamp(20px,4vw,56px)] pb-[100px] pt-[34px]">
      <p className="mb-2.5 text-[13px] text-ink-3">
        <Link to="/summary" className="hover:text-ink-2">Wani</Link> / {a.label}
      </p>
      <div className="flex items-center gap-3.5">
        <span
          style={{ '--h': a.hue } as CSSProperties}
          className="grid size-[46px] place-items-center rounded-[10px] border border-[color-mix(in_srgb,var(--h)_var(--tint-line),transparent)] bg-[color-mix(in_srgb,var(--h)_var(--tint),var(--bg))]"
        >
          <Icon size={24} strokeWidth={1.8} className="text-[var(--h)]" aria-hidden />
        </span>
        <h1 className="text-[38px] font-bold leading-[1.1] tracking-[-0.025em]">{a.label}</h1>
      </div>
      <p className="mt-3 max-w-[62ch] text-[15px] text-ink-2">{sentence}</p>
      {tiles && <div className="mt-[26px] grid grid-cols-[repeat(auto-fit,minmax(165px,1fr))] gap-3">{tiles}</div>}
      {says && <p className="mt-5 max-w-[80ch] text-[15px] [font-variant-numeric:lining-nums_proportional-nums]">{says}</p>}
      {!noTabs && (
        <div className="mt-8">
          <PageTabs value={tab} onChange={setTab} />
        </div>
      )}
      <div role={noTabs ? undefined : 'tabpanel'} className="pt-[var(--padc)]">{children(tab)}</div>
    </div>
  )
}
