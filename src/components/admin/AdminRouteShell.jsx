import AdminGuard from './AdminGuard'
import { AdminSettingsProvider } from '../../context/AdminSettingsContext'
import { AlertsProvider } from '../../context/AlertsContext'

export default function AdminRouteShell() {
  return (
    <AdminSettingsProvider>
      <AlertsProvider>
        <AdminGuard />
      </AlertsProvider>
    </AdminSettingsProvider>
  )
}
