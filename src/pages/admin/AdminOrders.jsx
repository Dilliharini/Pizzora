import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Ban, ChevronDown, Eye, RotateCcw, Search } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { ORDER_STATUSES } from '../../data/mockOrders'
import { useOrders } from '../../context/OrderContext'
import { formatINR } from '../../utils/format'

const PAYMENT_COLORS = {
  Paid: 'bg-emerald-500/15 text-emerald-400',
  Pending: 'bg-accent-warm/15 text-accent-warm',
  Refunded: 'bg-white/10 text-muted',
}

const customSummary = (c) =>
  [c.base, c.sauce, c.cheese, ...(c.toppings || [])].filter(Boolean).join(' · ')

export default function AdminOrders() {
  // Shared store: customer checkout creates orders here, and status changes made
  // below are exactly what the customer sees on the tracking page.
  const { orders, loading, error, updateStatus, cancelOrder, refreshOrders } = useOrders()
  const [params] = useSearchParams()
  const [query, setQuery] = useState(params.get('search') || '')
  const [statusFilter, setStatusFilter] = useState('All')
  const [viewingId, setViewingId] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)

  const viewing = orders.find((o) => o.id === viewingId) || null

  const changeStatus = async (id, status) => {
    setUpdatingId(id)
    try {
      await updateStatus(id, status)
      toast.success(`${id} marked "${status}"`)
    } catch (requestError) {
      toast.error(requestError.message || 'Could not update order status.')
    } finally {
      setUpdatingId(null)
    }
  }

  const cancel = async (id) => {
    setUpdatingId(id)
    try {
      await cancelOrder(id)
      toast.success(`${id} cancelled and eligible stock restored.`)
    } catch (requestError) {
      toast.error(requestError.message || 'Could not cancel this order.')
    } finally {
      setUpdatingId(null)
    }
  }

  const filtered = useMemo(
    () =>
      orders.filter(
        (o) =>
          (statusFilter === 'All' || o.status === statusFilter) &&
          (!query ||
            o.id.toLowerCase().includes(query.toLowerCase()) ||
            o.customer.toLowerCase().includes(query.toLowerCase()))
      ),
    [orders, query, statusFilter]
  )

  return (
    <AdminLayout title="Order Management" subtitle="Manage customer orders and fulfillment">
      {error && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm text-red-300">
          <span>{error}</span>
          <Button variant="ghost" onClick={() => refreshOrders().catch(() => {})}>
            <RotateCcw size={15} /> Retry
          </Button>
        </div>
      )}
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-3xl border border-line bg-bg-secondary p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by order ID or customer..."
            className="h-11 w-full rounded-full border border-line bg-card pl-11 pr-4 text-sm text-cream placeholder:text-muted/60 outline-none focus:border-accent"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['All', ...ORDER_STATUSES, 'Cancelled'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all ${
                statusFilter === s ? 'bg-accent text-cream' : 'border border-line text-muted hover:text-cream'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-6 overflow-hidden rounded-3xl border border-line bg-bg-secondary"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                <th className="px-6 py-4 font-bold">Order ID</th>
                <th className="px-6 py-4 font-bold">Customer</th>
                <th className="px-6 py-4 font-bold">Date</th>
                <th className="px-6 py-4 font-bold">Amount</th>
                <th className="px-6 py-4 font-bold">Payment</th>
                <th className="px-6 py-4 font-bold">Update Status</th>
                <th className="px-6 py-4 font-bold"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-b border-line/50 transition-colors hover:bg-white/[0.03]">
                  <td className="px-6 py-4 font-bold text-cream">
                    {o.id}
                    {o.source === 'customer' && (
                      <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent">
                        New
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-cream/85">{o.customer}</td>
                  <td className="px-6 py-4 text-muted">{o.date}</td>
                  <td className="px-6 py-4 font-semibold text-cream">{formatINR(o.amount)}</td>
                  <td className="px-6 py-4">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${PAYMENT_COLORS[o.paymentStatus] || PAYMENT_COLORS.Pending}`}>
                      {o.paymentStatus}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="relative">
                      {o.status === 'Cancelled' ? (
                        <span className="rounded-full border border-red-500/30 px-4 py-2 text-xs font-bold text-red-300">Cancelled</span>
                      ) : (
                      <select
                        value={o.status}
                        onChange={(e) => changeStatus(o.id, e.target.value)}
                        disabled={updatingId === o.id}
                        aria-label={`Status for ${o.id}`}
                        className="cursor-pointer appearance-none rounded-full border border-line bg-card py-2 pl-4 pr-9 text-xs font-bold text-cream outline-none focus:border-accent"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      )}
                      {o.status !== 'Cancelled' && <ChevronDown size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setViewingId(o.id)}
                        aria-label={`View ${o.id}`}
                        className="grid size-9 place-items-center rounded-full border border-line text-muted transition-colors hover:border-accent hover:text-accent"
                      >
                        <Eye size={16} />
                      </button>
                      {o.status === 'Order Received' && (
                        <button
                          onClick={() => cancel(o.id)}
                          disabled={updatingId === o.id}
                          aria-label={`Cancel ${o.id}`}
                          title="Cancel order and restore stock"
                          className="grid size-9 place-items-center rounded-full border border-red-500/30 text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                        >
                          <Ban size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <p className="px-6 py-12 text-center text-sm text-muted">Loading orders…</p>}
        {!loading && filtered.length === 0 && (
          <p className="px-6 py-12 text-center text-sm text-muted">No orders match your search.</p>
        )}
      </motion.div>

      {/* Detail modal */}
      <Modal open={!!viewing} onClose={() => setViewingId(null)} title={`Order ${viewing?.id ?? ''}`}>
        {viewing && (
          <div className="space-y-5 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Customer', viewing.customer],
                ['Phone', viewing.phone],
                ['Date', `${viewing.date} · ${viewing.time}`],
                ['Payment', `${viewing.paymentMethod} — ${viewing.paymentStatus}`],
                ['Status', viewing.status],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/[0.03] p-4">
                  <p className="text-xs uppercase tracking-wider text-muted">{k}</p>
                  <p className="mt-1 font-semibold text-cream">{v}</p>
                </div>
              ))}
            </div>
            <div className="rounded-2xl bg-white/[0.03] p-4">
              <p className="text-xs uppercase tracking-wider text-muted">Delivery address</p>
              <p className="mt-1 font-semibold text-cream">{viewing.address}</p>
            </div>
            <div>
              <p className="mb-2 text-xs uppercase tracking-wider text-muted">Items</p>
              <ul className="space-y-2">
                {viewing.items.map((i, idx) => (
                  <li key={idx} className="rounded-xl bg-white/[0.03] px-4 py-3">
                    <div className="flex justify-between gap-4">
                      <span className="text-cream/85">
                        {i.name} <span className="text-muted">× {i.qty}</span>
                      </span>
                      <span className="font-semibold text-cream">{formatINR(i.price * i.qty)}</span>
                    </div>
                    {i.custom && <p className="mt-1 text-xs leading-relaxed text-muted">{customSummary(i.custom)}</p>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex justify-between border-t border-line pt-4">
              <span className="font-display text-lg font-semibold text-cream">Total</span>
              <span className="font-display text-xl font-bold text-accent-warm">{formatINR(viewing.amount)}</span>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  )
}
