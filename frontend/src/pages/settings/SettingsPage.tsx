import { PageHeaderPlain } from './PageHeaderPlain'
import { Segmented } from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import { useTheme, type Density, type ThemeChoice } from '@/lib/theme'

/** Settings save as you make them: no Save button, a "Saved" toast with Undo each time (10.4). */
export default function SettingsPage() {
  const { theme, setTheme, density, setDensity } = useTheme()
  const toast = useToast()
  return (
    <div data-page="summary" className="mx-auto w-full max-w-[1120px] px-[clamp(20px,4vw,56px)] pb-[100px] pt-[34px]">
      <PageHeaderPlain title="Settings" sentence="Changes save as you make them." />
      <section aria-labelledby="appearance" className="mt-[var(--gap)] border-t border-line pt-[var(--padc)]">
        <h2 id="appearance" className="text-[18px] font-semibold tracking-[-0.01em]">Appearance</h2>
        <div className="mt-4 flex flex-col gap-5">
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Theme</p>
            <Segmented<ThemeChoice>
              label="Theme" value={theme}
              options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
              onChange={(next) => { const prev = theme; setTheme(next); toast({ message: 'Saved', onUndo: () => setTheme(prev) }) }}
            />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-2">Density</p>
            <Segmented<Density>
              label="Density" value={density}
              options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
              onChange={(next) => { const prev = density; setDensity(next); toast({ message: 'Saved', onUndo: () => setDensity(prev) }) }}
            />
          </div>
        </div>
      </section>
    </div>
  )
}
