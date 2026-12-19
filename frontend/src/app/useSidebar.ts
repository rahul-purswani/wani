import { useEffect, useState } from 'react'

const KEY = 'wani.sidebar'

/** Sidebar is a full panel or an icon rail. The person's choice is remembered; below 980px it is always a rail. */
export function useSidebar() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === 'collapsed')
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 980px)').matches)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 980px)')
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const toggle = () => setCollapsed((c) => { localStorage.setItem(KEY, c ? 'open' : 'collapsed'); return !c })
  return { rail: collapsed || narrow, collapsed, narrow, toggle }
}
