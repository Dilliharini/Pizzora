import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { TriangleAlert, ArrowRight, Bell, CheckCheck, Info, ShoppingBag } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import { useAlerts } from '../../context/AlertsContext'
import { useAdminSettings } from '../../context/AdminSettingsContext'
import { timeAgo } from '../../utils/format'

const SEVERITY = {
  critical: { label: 'Critical', card: 'border-red-500/40 bg-red-500/[0.06]', icon: 'bg-red-500/15 text-red-400', badge: 'bg-red-500/15 text-red-400' },
  warning: { label: 'Warning', card: 'border-accent-warm/30 bg-accent-warm/[0.05]', icon: 'bg-accent-warm/15 text-accent-warm', badge: 'bg-accent-warm/15 text-accent-warm' },
  info: { label: 'Info', card: 'border-line bg-bg-secondary', icon: 'bg-accent/12 text-accent', badge: 'bg-white/10 text-muted' },
}
const FILTERS = ['All', 'Unread', 'Low Stock', 'Orders']

export default function AdminAlerts() {
  const { alerts, unreadCount, markRead, markUnread, markAllRead } = useAlerts()
  const { settings } = useAdminSettings()
  const [filter, setFilter] = useState('All')

  const counts = useMemo(
    () => ({
      All: alerts.length,
      Unread: unreadCount,
      'Low Stock': alerts.filter((a) => a.type === 'Low Stock').length,
      Orders: alerts.filter((a) => a.type === 'Order').length,
    }),
    [alerts, unreadCount]
  )

  const visible = useMemo(
    () =>
      alerts.filter((a) =>
        filter === 'All' ? true : filter === 'Unread' ? !a.read : filter === 'Low Stock' ? a.type === 'Low Stock' : a.type === 'Order'
      ),
    [alerts, filter]
  )

  const bothOff = !settings.notifications.lowStock && !settings.notifications.newOrders

  return (
    <AdminLayout
      title="Stock Alerts"
      subtitle="Low-stock and order notifications from inventory and order activity"
      actions={
        <Button variant="ghost" onClick={markAllRead} disabled={unreadCount === 0} className="px-4! py-2.5!">
          <CheckCheck size={16} /> <span className="hidden sm:inline">Mark all read</span>
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              filter === f ? 'bg-accent text-cream' : 'border border-line text-muted hover:text-cream'
            }`}
          >
            {f}
            <span className={`rounded-full px-1.5 text-[10px] ${filter === f ? 'bg-black/20' : 'bg-white/10'}`}>{counts[f]}</span>
          </button>
        ))}
      </div>

      {bothOff && (
        <p className="mt-6 rounded-2xl border border-accent-warm/30 bg-accent-warm/10 px-5 py-4 text-sm text-accent-warm">
          Both alert types are switched off in Settings, so nothing is shown here.{' '}
          <Link to="/admin/settings" className="font-bold underline">Open notification preferences</Link>
        </p>
      )}

      {visible.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Bell}
            title={filter === 'Unread' ? "You're all caught up" : 'No alerts right now'}
            text={
              filter === 'Unread'
                ? 'Every alert has been read.'
                : 'Alerts appear when stock runs low or a new order arrives.'
            }
          />
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          <AnimatePresence initial={false}>
            {visible.map((a) => {
              const sev = SEVERITY[a.severity]
              const Icon = a.type === 'Order' ? ShoppingBag : a.severity === 'info' ? Info : TriangleAlert
              return (
                <motion.li
                  layout
                  key={a.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.25 }}
                  className={`relative flex flex-col gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center ${sev.card} ${a.read ? 'opacity-70' : ''}`}
                >
                  <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${sev.icon}`}>
                    <Icon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!a.read && <span className="size-2 rounded-full bg-accent" aria-label="Unread" />}
                      <h3 className="text-sm font-bold text-cream">{a.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${sev.badge}`}>
                        {sev.label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{a.message}</p>
                    <p className="mt-1.5 text-xs text-muted/70">{a.ts ? timeAgo(a.ts) : 'Current status'}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {a.link && (
                      <Link
                        to={a.link.to}
                        onClick={() => markRead(a.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-bold text-cream transition-colors hover:bg-[#f0563c]"
                      >
                        {a.link.label} <ArrowRight size={13} />
                      </Link>
                    )}
                    <button
                      onClick={() => (a.read ? markUnread(a.id) : markRead(a.id))}
                      className="rounded-full border border-line px-4 py-2 text-xs font-bold text-muted transition-colors hover:border-accent hover:text-accent"
                    >
                      {a.read ? 'Mark unread' : 'Mark read'}
                    </button>
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </AdminLayout>
  )
}
