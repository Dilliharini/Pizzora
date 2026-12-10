import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { LogOut, RotateCcw, Save, Store, User } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import Toggle from '../../components/ui/Toggle'
import { useAuth } from '../../context/AuthContext'
import { useAdminSettings, DEFAULT_SETTINGS } from '../../context/AdminSettingsContext'
import { useOrders } from '../../context/OrderContext'
import { useInventory } from '../../context/InventoryContext'
import { useAlerts } from '../../context/AlertsContext'
import { USE_MOCK_DATA } from '../../services/api'

const EMAIL_RE = /^\S+@\S+\.\S+$/
const inputCls =
  'h-11 w-full rounded-xl border border-line bg-card px-4 text-sm text-cream placeholder:text-muted/60 outline-none transition-colors focus:border-accent'
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted'

function Section({ icon: Icon, title, text, delay = 0, children }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8"
    >
      <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-cream">
        <Icon size={19} className="text-accent" /> {title}
      </h2>
      {text && <p className="mt-1.5 text-sm text-muted">{text}</p>}
      <div className="mt-6">{children}</div>
    </motion.section>
  )
}

export default function AdminSettings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { settings, saveSettings, resetSettings } = useAdminSettings()
  const { resetOrders } = useOrders()
  const { resetInventory } = useInventory()
  const { resetAlerts } = useAlerts()

  const [draft, setDraft] = useState(settings)
  const [errors, setErrors] = useState({})
  const [confirmReset, setConfirmReset] = useState(false)

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings)
  const set = (group, key) => (e) => setDraft((d) => ({ ...d, [group]: { ...d[group], [key]: e.target.value } }))
  const setNotif = (key) => (value) => setDraft((d) => ({ ...d, notifications: { ...d.notifications, [key]: value } }))

  const save = (e) => {
    e.preventDefault()
    const errs = {}
    if (draft.restaurant.name.trim().length < 2) errs.rName = 'Enter the restaurant name'
    if (draft.restaurant.email && !EMAIL_RE.test(draft.restaurant.email)) errs.rEmail = 'Enter a valid email'
    if (draft.restaurant.phone && draft.restaurant.phone.replace(/\D/g, '').length < 8) errs.rPhone = 'Enter a valid phone number'
    const radius = Number(draft.restaurant.deliveryRadius)
    if (!Number.isFinite(radius) || radius < 1 || radius > 50) errs.rRadius = 'Enter 1–50 km'
    if (draft.profile.email && !EMAIL_RE.test(draft.profile.email)) errs.pEmail = 'Enter a valid email'
    setErrors(errs)
    if (Object.keys(errs).length) {
      toast.error('Please fix the highlighted fields')
      return
    }
    saveSettings({ ...draft, restaurant: { ...draft.restaurant, deliveryRadius: radius } })
    toast.success('Settings saved in this browser only.')
  }

  const discard = () => {
    setDraft(settings)
    setErrors({})
  }

  const doReset = () => {
    resetOrders()
    resetInventory()
    resetAlerts()
    resetSettings()
    setDraft(DEFAULT_SETTINGS)
    setErrors({})
    setConfirmReset(false)
    toast.success('Demo data restored to its starting state')
  }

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

  return (
    <AdminLayout title="Settings" subtitle="Profile, restaurant and notification preferences — demo data">
      <form onSubmit={save} noValidate className="mx-auto max-w-3xl space-y-6">
        <Section icon={User} title="Admin Profile" text="Profile preferences are stored locally; account identity comes from the backend." delay={0.02}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="p-name">Display name</label>
              <input id="p-name" value={draft.profile.name} onChange={set('profile', 'name')} placeholder={user?.name || 'Administrator'} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="p-email">Email</label>
              <input id="p-email" type="email" value={draft.profile.email} onChange={set('profile', 'email')} placeholder={user?.email || 'you@example.com'} className={inputCls} />
              {errors.pEmail && <p className="mt-1 text-xs text-accent">{errors.pEmail}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="p-phone">Phone</label>
              <input id="p-phone" value={draft.profile.phone} onChange={set('profile', 'phone')} placeholder="Optional" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Role</label>
              <div className="flex h-11 items-center rounded-xl border border-line bg-card/50 px-4 text-sm text-muted">
                Administrator account
              </div>
            </div>
          </div>
        </Section>

        <Section icon={Store} title="Restaurant Information" text="Shown to customers once connected to the backend." delay={0.06}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="r-name">Restaurant name</label>
              <input id="r-name" value={draft.restaurant.name} onChange={set('restaurant', 'name')} className={inputCls} />
              {errors.rName && <p className="mt-1 text-xs text-accent">{errors.rName}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="r-address">Address</label>
              <input id="r-address" value={draft.restaurant.address} onChange={set('restaurant', 'address')} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="r-phone">Phone</label>
              <input id="r-phone" value={draft.restaurant.phone} onChange={set('restaurant', 'phone')} className={inputCls} />
              {errors.rPhone && <p className="mt-1 text-xs text-accent">{errors.rPhone}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="r-email">Contact email</label>
              <input id="r-email" type="email" value={draft.restaurant.email} onChange={set('restaurant', 'email')} className={inputCls} />
              {errors.rEmail && <p className="mt-1 text-xs text-accent">{errors.rEmail}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="r-hours">Opening hours</label>
              <input id="r-hours" value={draft.restaurant.hours} onChange={set('restaurant', 'hours')} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="r-radius">Delivery radius (km)</label>
              <input id="r-radius" type="number" min="1" max="50" value={draft.restaurant.deliveryRadius} onChange={set('restaurant', 'deliveryRadius')} className={inputCls} />
              {errors.rRadius && <p className="mt-1 text-xs text-accent">{errors.rRadius}</p>}
            </div>
          </div>
        </Section>

        <Section icon={Save} title="Notification Preferences" text="These control which alerts appear on the Stock Alerts page and in the sidebar badge." delay={0.1}>
          <div className="divide-y divide-line">
            <Toggle
              checked={draft.notifications.lowStock}
              onChange={setNotif('lowStock')}
              label="Low-stock alerts"
              description="Raise an alert when an ingredient is low or out of stock."
            />
            <Toggle
              checked={draft.notifications.newOrders}
              onChange={setNotif('newOrders')}
              label="New order alerts"
              description="Raise an alert for every order waiting to be picked up by the kitchen."
            />
            <Toggle
              checked={false}
              onChange={() => {}}
              disabled
              label="Email notifications"
              description="Email delivery is not configured."
            />
          </div>
        </Section>

        {/* Save bar */}
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-bg/90 px-5 py-3.5 backdrop-blur-xl">
          <p className="text-xs text-muted">{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</p>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={discard} disabled={!dirty}>Discard</Button>
            <Button type="submit" disabled={!dirty}>
              <Save size={15} /> Save Changes
            </Button>
          </div>
        </div>
      </form>

      {/* Session + demo data */}
      <div className="mx-auto mt-6 grid max-w-3xl gap-6 sm:grid-cols-2">
        {USE_MOCK_DATA && (
          <Section icon={RotateCcw} title="Demo Data" text="Restore local demo orders, stock levels, alerts and settings to their starting state.">
            <Button variant="secondary" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={15} /> Reset Demo Data
            </Button>
          </Section>
        )}
        <Section icon={LogOut} title="Session" text="End your administrator session on this device.">
          <Button variant="secondary" onClick={doLogout}>
            <LogOut size={15} /> Logout
          </Button>
        </Section>
      </div>

      {USE_MOCK_DATA && <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all demo data?">
        <p className="text-sm leading-relaxed text-muted">
          This removes any orders you placed, restores stock levels, clears read flags and resets these
          settings. Your cart and sign-in are not affected.
        </p>
        <div className="mt-6 flex justify-end gap-3 border-t border-line pt-5">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button onClick={doReset}>Yes, reset</Button>
        </div>
      </Modal>}
    </AdminLayout>
  )
}
