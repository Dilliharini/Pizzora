import { createContext, useCallback, useContext, useMemo } from 'react'
import { useOrders } from './OrderContext'
import { useInventory } from './InventoryContext'
import { useAdminSettings } from './AdminSettingsContext'
import { usePersistedState } from '../hooks/usePersistedState'
import { formatINR } from '../utils/format'

const AlertsContext = createContext(null)
const STORAGE_KEY = 'pizzora_alert_reads_v1'
const SEVERITY_RANK = { critical: 0, warning: 1, info: 2 }

// Alerts are DERIVED from the live stock and order stores, so they can never go
// stale: restock an item and its alert disappears; a new order raises one until
// the kitchen picks it up. Only the "read" flags are stored. Later the backend
// (node-cron + Socket.IO) will push real alerts to the same shape.

const orderTs = (o) => new Date(o.createdAt || `${o.date}T${o.time || '00:00'}:00`).getTime()

export function AlertsProvider({ children }) {
  const { orders } = useOrders()
  const { items, stockStatus } = useInventory()
  const { settings } = useAdminSettings()
  const [readIds, setReadIds] = usePersistedState(STORAGE_KEY, () => [])

  const alerts = useMemo(() => {
    const list = []

    if (settings.notifications.lowStock) {
      for (const item of items) {
        const status = stockStatus(item)
        if (status === 'In Stock') continue
        const out = status === 'Out of Stock'
        list.push({
          id: `stock:${item.id}:${out ? 'out' : 'low'}`,
          type: 'Low Stock',
          severity: out ? 'critical' : 'warning',
          title: out ? `${item.name} is out of stock` : `${item.name} is running low`,
          message: out
            ? `${item.name} (${item.category}) is at 0 ${item.unit}. Customers cannot select it in the builder.`
            : `${item.quantity} ${item.unit} left, below the ${item.threshold} ${item.unit} threshold.`,
          ts: item.updatedAt ? new Date(item.updatedAt).getTime() : 0,
          link: { to: `/admin/inventory?search=${encodeURIComponent(item.name)}`, label: 'Restock' },
        })
      }
    }

    if (settings.notifications.newOrders) {
      for (const o of orders) {
        if (o.status !== 'Order Received') continue
        const count = o.items.reduce((s, i) => s + i.qty, 0)
        list.push({
          id: `order:${o.id}`,
          type: 'Order',
          severity: 'info',
          title: `New order ${o.id}`,
          message: `${o.customer} placed a ${formatINR(o.amount)} order (${count} item${count > 1 ? 's' : ''}, ${o.paymentMethod}).`,
          ts: orderTs(o),
          link: { to: `/admin/orders?search=${encodeURIComponent(o.id)}`, label: 'View order' },
        })
      }
    }

    list.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.ts - a.ts)
    return list.map((a) => ({ ...a, read: readIds.includes(a.id) }))
  }, [items, orders, settings.notifications, stockStatus, readIds])

  const unreadCount = useMemo(() => alerts.filter((a) => !a.read).length, [alerts])

  const markRead = useCallback((id) => setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id].slice(-300))), [setReadIds])
  const markUnread = useCallback((id) => setReadIds((prev) => prev.filter((x) => x !== id)), [setReadIds])
  const markAllRead = useCallback(
    () => setReadIds((prev) => Array.from(new Set([...prev, ...alerts.map((a) => a.id)])).slice(-300)),
    [setReadIds, alerts]
  )
  const resetAlerts = useCallback(() => setReadIds([]), [setReadIds])

  const value = useMemo(
    () => ({ alerts, unreadCount, markRead, markUnread, markAllRead, resetAlerts }),
    [alerts, unreadCount, markRead, markUnread, markAllRead, resetAlerts]
  )
  return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>
}

export function useAlerts() {
  const ctx = useContext(AlertsContext)
  if (!ctx) throw new Error('useAlerts must be used within AlertsProvider')
  return ctx
}
