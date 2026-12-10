import { createContext, useCallback, useContext, useMemo } from 'react'
import { usePersistedState } from '../hooks/usePersistedState'

const AdminSettingsContext = createContext(null)
const STORAGE_KEY = 'pizzora_admin_settings_v1'

// Demo settings kept in the browser. Later: GET/PATCH /api/admin/settings.
export const DEFAULT_SETTINGS = {
  profile: { name: '', email: '', phone: '' },
  restaurant: {
    name: 'Pizzora Foods Pvt. Ltd.',
    address: '12 Artisan Lane, Lower Parel, Mumbai 400013',
    phone: '+91 22 4000 8282',
    email: 'hello@pizzora.in',
    hours: '11:00 – 23:30',
    deliveryRadius: 8,
  },
  notifications: { lowStock: true, newOrders: true },
}

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v)

// Fill any missing keys so older saved data never breaks the UI.
const merge = (stored) => ({
  profile: { ...DEFAULT_SETTINGS.profile, ...stored?.profile },
  restaurant: { ...DEFAULT_SETTINGS.restaurant, ...stored?.restaurant },
  notifications: { ...DEFAULT_SETTINGS.notifications, ...stored?.notifications },
})

export function AdminSettingsProvider({ children }) {
  const [stored, setStored] = usePersistedState(STORAGE_KEY, () => DEFAULT_SETTINGS, isObject)
  const settings = useMemo(() => merge(stored), [stored])

  const saveSettings = useCallback((next) => setStored(merge(next)), [setStored])
  const resetSettings = useCallback(() => setStored(DEFAULT_SETTINGS), [setStored])

  const value = useMemo(() => ({ settings, saveSettings, resetSettings }), [settings, saveSettings, resetSettings])
  return <AdminSettingsContext.Provider value={value}>{children}</AdminSettingsContext.Provider>
}

export function useAdminSettings() {
  const ctx = useContext(AdminSettingsContext)
  if (!ctx) throw new Error('useAdminSettings must be used within AdminSettingsProvider')
  return ctx
}
