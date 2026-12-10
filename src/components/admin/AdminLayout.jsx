import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import {
  Bell,
  ChefHat,
  ExternalLink,
  Leaf,
  LayoutDashboard,
  LogOut,
  Package,
  PackagePlus,
  Pizza,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useAlerts } from '../../context/AlertsContext'
import { useAdminSettings } from '../../context/AdminSettingsContext'
import DemoBadge from '../../components/ui/DemoBadge'

const items = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/products', label: 'Products', icon: PackagePlus },
  { to: '/admin/inventory', label: 'Inventory', icon: Package },
  { to: '/admin/ingredients', label: 'Ingredients', icon: Leaf },
  { to: '/admin/alerts', label: 'Stock Alerts', icon: Bell },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth()
  const { unreadCount } = useAlerts()
  const { settings } = useAdminSettings()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  // Escape closes the mobile drawer; page scroll is locked while it is open.
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e) => e.key === 'Escape' && setMobileOpen(false)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [mobileOpen])

  const doLogout = async () => {
    try {
      await logout()
      toast.success('Signed out')
    } catch (error) {
      toast.error(error.message || 'The server session could not be cleared.')
    } finally {
      navigate('/admin/login')
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/admin/dashboard" className="flex items-center gap-2.5 px-6 py-6">
        <span className="grid size-10 place-items-center rounded-xl bg-accent">
          <Pizza size={22} className="text-cream" />
        </span>
        <span>
          <span className="block font-display text-base font-bold tracking-[0.15em] text-cream">
            PIZZORA
          </span>
          <span className="block text-[10px] font-bold uppercase tracking-[0.3em] text-accent-warm">
            Admin Panel
          </span>
        </span>
      </Link>

      <nav className="mt-4 flex-1 space-y-1 px-3">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-accent/15 text-accent shadow-[inset_2px_0_0_#e94b32]'
                  : 'text-muted hover:bg-white/5 hover:text-cream'
              }`
            }
          >
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {to === '/admin/alerts' && unreadCount > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-extrabold text-cream">
                {unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-2 border-t border-line p-4">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-muted transition-colors hover:bg-white/5 hover:text-cream"
        >
          <ExternalLink size={17} /> View Storefront
        </Link>
        <button
          onClick={doLogout}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-muted transition-colors hover:bg-accent/10 hover:text-accent"
        >
          <LogOut size={17} /> Logout
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-bg">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-bg-secondary lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} aria-hidden="true" />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Admin navigation"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 left-0 w-72 border-r border-line bg-bg-secondary"
            >
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="absolute right-4 top-6 text-muted hover:text-cream"
              >
                <X size={20} />
              </button>
              {sidebar}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="grid size-10 place-items-center rounded-xl border border-line text-cream lg:hidden"
              >
                <ChefHat size={18} />
              </button>
              <div>
                <h1 className="font-display text-2xl font-semibold leading-tight text-cream sm:text-3xl">{title}</h1>
                {subtitle && <p className="hidden text-xs text-muted sm:block">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {actions}
              <Link
                to="/admin/alerts"
                aria-label={`Alerts${unreadCount ? ` (${unreadCount} unread)` : ''}`}
                className="relative grid size-9 place-items-center rounded-full border border-line text-muted transition-colors hover:border-accent/60 hover:text-cream"
              >
                <Bell size={16} />
                {unreadCount > 0 && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-accent" />}
              </Link>
              <DemoBadge className="hidden sm:inline-flex" />
              <span className="grid size-9 place-items-center rounded-full bg-accent/15 text-sm font-bold text-accent">
                {(settings.profile.name || user?.name || 'Admin')[0].toUpperCase()}
              </span>
            </div>
          </div>
        </header>
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="p-5 sm:p-8 lg:p-10"
        >
          {children}
        </motion.main>
      </div>
    </div>
  )
}
