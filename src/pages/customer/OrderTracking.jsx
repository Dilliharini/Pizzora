import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bike, Check, ChefHat, CircleCheck, Clock, MapPin, Package, Play, ReceiptText, Search, Sparkles, Square } from 'lucide-react'
import Button from '../../components/ui/Button'
import DemoBadge from '../../components/ui/DemoBadge'
import { useOrders } from '../../context/OrderContext'
import { useOrderTracking } from '../../hooks/useOrderTracking'
import { USE_MOCK_DATA } from '../../services/api'
import { formatINR } from '../../utils/format'

const STAGE_META = [
  { label: 'Order Received', icon: CircleCheck, blurb: 'We got your order and confirmed it.' },
  { label: 'In Kitchen', icon: ChefHat, blurb: 'Hand-stretched, sauced and into the oven.' },
  { label: 'Sent to Delivery', icon: Bike, blurb: 'Boxed hot and handed to your rider.' },
  { label: 'Delivered', icon: Package, blurb: 'Enjoy! It has been a pleasure.' },
]

const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : null

const customSummary = (c) =>
  [c.base, c.sauce, c.cheese, ...(c.toppings || [])].filter(Boolean).join(' · ')

/* ---------- Order lookup (no id, or id not found) ---------- */
function TrackLookup({ notFoundId }) {
  const navigate = useNavigate()
  const { orders, loading: ordersLoading, error: ordersError } = useOrders()
  const [value, setValue] = useState(notFoundId || '')

  const mine = orders.slice(0, 5)
  const demo = USE_MOCK_DATA ? orders.filter((o) => o.source !== 'customer' && o.status !== 'Delivered').slice(0, 3) : []

  const go = (id) => navigate(`/order-tracking?id=${encodeURIComponent(id.trim().toUpperCase())}`)
  const submit = (e) => {
    e.preventDefault()
    if (value.trim()) go(value)
  }

  const chip =
    'rounded-full border border-line px-4 py-2 text-xs font-bold text-cream transition-colors hover:border-accent hover:text-accent'

  return (
    <main className="pt-28 sm:pt-32">
      <div className="mx-auto max-w-2xl px-5 pb-24 sm:px-8">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-display text-3xl font-bold leading-tight text-cream sm:text-4xl">Track Order</h1>
          <DemoBadge />
        </div>

        {notFoundId ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-accent">
            <ReceiptText size={16} /> We could not find order {notFoundId}. Check the ID and try again.
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">Enter your order ID to follow it from kitchen to doorstep.</p>
        )}
        {ordersLoading && <p className="mt-8 text-sm text-muted">Loading your recent orders…</p>}
        {ordersError && <p role="alert" className="mt-8 text-sm text-accent">{ordersError}</p>}

        <form onSubmit={submit} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. PZR-1048"
              aria-label="Order ID"
              className="h-12 w-full rounded-full border border-line bg-card pl-11 pr-4 text-sm text-cream placeholder:text-muted/60 outline-none transition-colors focus:border-accent"
            />
          </div>
          <Button type="submit">Track</Button>
        </form>

        {mine.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-accent-warm">Your recent orders</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {mine.map((o) => (
                <button key={o.id} onClick={() => go(o.id)} className={chip}>
                  {o.id} · {o.status}
                </button>
              ))}
            </div>
          </section>
        )}

        {demo.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-muted">Try a sample order</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {demo.map((o) => (
                <button key={o.id} onClick={() => go(o.id)} className={chip}>
                  {o.id} · {o.status}
                </button>
              ))}
            </div>
          </section>
        )}

        {mine.length === 0 && (
          <div className="mt-10 flex flex-wrap gap-3">
            <Button to="/menu" variant="secondary">
              Browse Menu
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}

/* ---------- Tracking view ---------- */
export default function OrderTracking() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const tracking = useOrderTracking(id)
  const { order, stageIndex, isFinal, simulating, startSimulation, stopSimulation, connection } = tracking

  if (!id) return <TrackLookup />
  if (tracking.loading) {
    return <main className="pt-32 text-center text-muted">Loading order status…</main>
  }
  if (tracking.error) {
    return (
      <main className="pt-28 sm:pt-32">
        <div className="mx-auto max-w-2xl px-5 pb-24 text-center">
          <p role="alert" className="text-sm text-accent">{tracking.error}</p>
          <Button className="mt-5" onClick={tracking.refresh}>Try Again</Button>
        </div>
      </main>
    )
  }
  if (!order) return <TrackLookup notFoundId={id} />

  const ratio = Math.max(0, Math.min(STAGE_META.length - 1, stageIndex)) / (STAGE_META.length - 1)
  const eta = Math.max(5, (order.etaMinutes ?? 35) - stageIndex * 10)
  const stageTime = (label, i) => {
    const entry = order.history?.find((h) => h.status === label)
    return fmtTime(entry?.at || (i === 0 ? order.createdAt : null))
  }

  return (
    <main className="pt-28 sm:pt-32">
      <div className="mx-auto max-w-4xl px-5 pb-24 sm:px-8">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-display text-3xl font-bold leading-tight text-cream sm:text-4xl">Track Order</h1>
          <DemoBadge />
          <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-muted">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            {connection.label}
          </span>
        </div>
        <p className="mt-3 max-w-xl text-sm text-muted">
          {USE_MOCK_DATA
            ? 'Order progress is shown from the local demo store.'
            : 'Order status refreshes automatically while the order is in progress.'}
        </p>

        {/* Status card */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-10 rounded-3xl border border-line bg-gradient-to-br from-bg-secondary to-card p-8 sm:p-10"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-muted">Order ID</p>
              <p className="mt-1 font-display text-3xl font-bold text-cream">{order.id}</p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-4 py-2">
              <Clock size={15} className="text-accent-warm" />
              <span className="text-sm font-bold text-accent-warm">
                {tracking.isCancelled ? 'Cancelled' : isFinal ? 'Delivered' : `ETA ~${eta} min`}
              </span>
            </div>
          </div>

          {/* Timeline */}
          {!tracking.isCancelled && <div className="relative mt-12">
            {/* mobile: vertical track */}
            <div className="absolute bottom-6 left-6 top-6 w-0.5 -translate-x-1/2 rounded bg-line sm:hidden">
              <motion.div
                className="w-full rounded bg-gradient-to-b from-accent to-accent-warm"
                initial={false}
                animate={{ height: `${ratio * 100}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
            {/* desktop: horizontal track between first and last node centres */}
            <div className="absolute left-[12.5%] right-[12.5%] top-6 hidden h-0.5 -translate-y-1/2 rounded bg-line sm:block">
              <motion.div
                className="h-full rounded bg-gradient-to-r from-accent to-accent-warm"
                initial={false}
                animate={{ width: `${ratio * 100}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>

            <div className="grid gap-10 sm:grid-cols-4 sm:gap-0">
              {STAGE_META.map((s, i) => {
                const done = i < stageIndex || (isFinal && i === stageIndex)
                const active = i === stageIndex && !isFinal
                const Icon = s.icon
                const time = i <= stageIndex ? stageTime(s.label, i) : null
                return (
                  <div key={s.label} className="relative flex gap-4 sm:flex-col sm:items-center sm:px-2 sm:text-center">
                    <span
                      className={`relative z-10 grid size-12 shrink-0 place-items-center rounded-full border-2 transition-all duration-500 ${
                        done
                          ? 'border-accent bg-accent text-cream'
                          : active
                            ? 'border-accent bg-bg text-accent'
                            : 'border-line bg-bg-secondary text-muted'
                      }`}
                    >
                      {done ? <Check size={18} strokeWidth={3} /> : <Icon size={19} />}
                      {active && (
                        <motion.span
                          className="absolute inset-0 rounded-full border-2 border-accent"
                          animate={{ scale: [1, 1.5], opacity: [0.7, 0] }}
                          transition={{ duration: 1.4, repeat: Infinity }}
                        />
                      )}
                    </span>
                    <div className="sm:mt-3">
                      <p className={`text-sm font-bold ${i <= stageIndex ? 'text-cream' : 'text-muted'}`}>{s.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{s.blurb}</p>
                      {time && <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-accent-warm">{time}</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>}

          {tracking.isCancelled ? (
            <p className="mt-10 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm font-semibold text-red-300">
              This order was cancelled. Contact support if you believe this is an error.
            </p>
          ) : <AnimatePresence mode="wait">
            <motion.p
              key={stageIndex}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-10 flex items-center gap-2 rounded-2xl border border-accent/30 bg-accent/10 px-5 py-3.5 text-sm font-semibold text-accent-warm"
            >
              <Sparkles size={16} />
              {STAGE_META[stageIndex].label} — {STAGE_META[stageIndex].blurb}
            </motion.p>
          </AnimatePresence>}

          {!isFinal && USE_MOCK_DATA && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-bg/50 px-5 py-4">
              <p className="max-w-md text-xs leading-relaxed text-muted">
                Waiting on the kitchen. Open <span className="font-bold text-cream/85">Admin → Orders</span> in
                another tab to move this order forward, or preview the journey here.
              </p>
              <Button variant="ghost" onClick={simulating ? stopSimulation : startSimulation}>
                {simulating ? (
                  <>
                    <Square size={14} /> Stop preview
                  </>
                ) : (
                  <>
                    <Play size={14} /> Preview progress
                  </>
                )}
              </Button>
            </div>
          )}
        </motion.section>

        {/* Details */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8">
            <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-cream">
              <ReceiptText size={18} className="text-accent" /> Order Details
            </h2>
            <ul className="mt-5 space-y-3 text-sm">
              {order.items.map((i, idx) => (
                <li key={idx}>
                  <div className="flex justify-between gap-4">
                    <span className="text-cream/85">
                      {i.name} <span className="text-muted">× {i.qty}</span>
                    </span>
                    <span className="font-semibold text-cream">{formatINR(i.price * i.qty)}</span>
                  </div>
                  {i.custom && <p className="mt-0.5 text-xs leading-relaxed text-muted">{customSummary(i.custom)}</p>}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-between border-t border-line pt-4">
              <span className="font-display text-lg font-semibold text-cream">
                {order.paymentStatus === 'Paid' ? 'Total paid' : 'Total'}
              </span>
              <span className="font-display text-xl font-bold text-accent-warm">{formatINR(order.amount)}</span>
            </div>
            <p className="mt-3 text-xs text-muted">
              Payment: {order.paymentMethod || 'Razorpay (Demo)'} · {order.paymentStatus || 'Paid'}
            </p>
          </section>

          <section className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8">
            <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-cream">
              <MapPin size={18} className="text-accent" /> Delivering To
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-cream/85">{order.address}</p>
            <p className="mt-2 text-xs text-muted">
              Placed on {order.date} at {order.time || '—'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to="/menu" variant="secondary">
                Order Something Else
              </Button>
              <Button to="/order-tracking" variant="ghost">
                Track Another
              </Button>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
