import { PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import type { CSSProperties } from 'react'
import logoLight from '@logos/export/icon.svg'
import logoDark from '@logos/export/dark/icon.svg'
import { AREAS, LATER, MONEY_AREAS, type Area } from '@/lib/areas'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { BackupButton } from './BackupButton'
import { useSidebar } from './useSidebar'

const ICON = 19

const linkCls = (rail: boolean) => ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-2.5 rounded-md py-1.5 font-medium text-ink-2 no-underline hover:bg-hover hover:text-ink',
    rail ? 'justify-center px-0' : 'px-2.5',
    isActive && 'bg-[color-mix(in_srgb,var(--h,var(--ink))_13%,transparent)] text-ink',
  )

function AreaLink({ area, rail }: { area: Area; rail: boolean }) {
  const Icon = area.icon
  return (
    <NavLink to={area.path} className={linkCls(rail)} style={{ '--h': area.hue } as CSSProperties} title={area.label}>
      <Icon size={ICON} strokeWidth={1.8} className="flex-none text-[var(--h)]" aria-hidden />
      <span className={rail ? 'sr-only' : undefined}>{area.label}</span>
    </NavLink>
  )
}

export function Sidebar() {
  const { resolved } = useTheme()
  const { rail, narrow, collapsed, toggle } = useSidebar()
  const logo = resolved === 'dark' ? logoDark : logoLight

  return (
    <aside
      className={cn(
        'group/side sticky top-0 flex h-screen flex-none flex-col gap-0.5 border-r border-line bg-side px-2.5 py-4 transition-[width] duration-150',
        rail ? 'w-[60px]' : 'w-[var(--sidebar-w)]',
      )}
    >
      <div className={cn('mb-10 flex items-center', rail ? 'flex-col gap-2' : 'justify-between pl-2.5')}>
        <div className="flex items-center gap-3">
          <img src={logo} alt="" width={28} height={28} />
          <span className={cn('text-[20px] font-[650] tracking-[-0.01em]', rail && 'sr-only')}>Wani</span>
        </div>
        {!narrow && (
          <button
            onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'grid size-8 cursor-pointer place-items-center rounded-md text-ink-2 transition-opacity duration-100 hover:bg-hover hover:text-ink focus-visible:opacity-100',
              // Appears when the sidebar is hovered or the button has keyboard focus. Always visible on touch screens.
              'opacity-0 group-hover/side:opacity-100 [@media(hover:none)]:opacity-100',
            )}
          >
            {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.8} /> : <PanelLeftClose size={18} strokeWidth={1.8} />}
          </button>
        )}
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5">
        <AreaLink area={AREAS.summary} rail={rail} />
        {MONEY_AREAS.map((k) => <AreaLink key={k} area={AREAS[k]} rail={rail} />)}

        <small className={cn('block px-2.5 pb-1 pt-3.5 text-[12px] font-medium text-ink-3', rail && 'sr-only')}>Later</small>
        {rail && <div className="my-2 border-t border-line" aria-hidden />}
        {LATER.map(({ label, icon: Icon }) => (
          <div
            key={label} aria-disabled="true" title={`${label} (later)`}
            className={cn('flex cursor-default items-center gap-2.5 py-1.5 font-medium text-ink-3 opacity-60', rail ? 'justify-center' : 'px-2.5')}
          >
            <Icon size={ICON} strokeWidth={1.8} aria-hidden />
            <span className={rail ? 'sr-only' : undefined}>{label}</span>
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <NavLink to="/settings" className={linkCls(rail)} title="Settings">
          <Settings size={ICON} strokeWidth={1.8} aria-hidden />
          <span className={rail ? 'sr-only' : undefined}>Settings</span>
        </NavLink>
        <BackupButton rail={rail} />
      </div>
    </aside>
  )
}
