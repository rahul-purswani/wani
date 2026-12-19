import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/lib/theme'
import ExpensesPage from '@/pages/expenses/ExpensesPage'
import IncomePage from '@/pages/income/IncomePage'
import InvestmentsPage from '@/pages/investments/InvestmentsPage'
import SavingsPage from '@/pages/savings/SavingsPage'
import SettingsPage from '@/pages/settings/SettingsPage'
import SummaryPage from '@/pages/summary/SummaryPage'
import { Shell } from './Shell'

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Navigate to="/summary" replace />} />
            <Route path="summary" element={<SummaryPage />} />
            <Route path="income" element={<IncomePage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route path="savings" element={<SavingsPage />} />
            <Route path="investments" element={<InvestmentsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/summary" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}
