import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type Density = 'comfortable' | 'compact'

interface ThemeCtx {
  theme: ThemeChoice
  setTheme: (t: ThemeChoice) => void
  density: Density
  setDensity: (d: Density) => void
  /** The theme actually shown (system resolved) */
  resolved: 'light' | 'dark'
}

const Ctx = createContext<ThemeCtx | null>(null)
const read = <T extends string>(key: string, fallback: T) =>
  (localStorage.getItem(key) as T | null) ?? fallback

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeChoice>(() => read('wani.theme', 'system'))
  const [density, setDensity] = useState<Density>(() => read('wani.density', 'comfortable'))
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => setSystemDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  useLayoutEffect(() => {
    const root = document.documentElement
    // No attribute = follow the system (tokens.css handles it)
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    root.setAttribute('data-density', density)
    localStorage.setItem('wani.theme', theme)
    localStorage.setItem('wani.density', density)
  }, [theme, density])

  const value = useMemo<ThemeCtx>(
    () => ({
      theme, setTheme, density, setDensity,
      resolved: theme === 'system' ? (systemDark ? 'dark' : 'light') : theme,
    }),
    [theme, density, systemDark],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTheme must be used inside ThemeProvider')
  return v
}
