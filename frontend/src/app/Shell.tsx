import { Outlet } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { Sidebar } from './Sidebar'

export function Shell() {
  return (
    <ToastProvider>
      <a href="#main" className="absolute left-[-999px] top-2 z-[100] rounded-md bg-ink px-3.5 py-2 text-bg focus:left-3">
        Skip to content
      </a>
      <div className="flex min-h-screen">
        <Sidebar />
        <main id="main" className="min-w-0 flex-1" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </ToastProvider>
  )
}
