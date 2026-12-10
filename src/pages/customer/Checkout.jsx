import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Banknote, CreditCard, LoaderCircle, Lock, MapPin, Phone, ShoppingBag, User } from 'lucide-react'
import Button from '../../components/ui/Button'
import DemoBadge from '../../components/ui/DemoBadge'
import EmptyState from '../../components/ui/EmptyState'
import PizzaImage from '../../components/ui/PizzaImage'
import { useCart } from '../../context/CartContext'
import { useOrders } from '../../context/OrderContext'
import { useInventory } from '../../context/InventoryContext'
import { paymentService } from '../../services/paymentService'
import { USE_MOCK_DATA } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { cartTotals, formatINR } from '../../utils/format'

export default function Checkout() {
  const { items, clear } = useCart()
  const totals = cartTotals(items)
  const { createOrder, recordOrder } = useOrders()
  const { findShortages, consumeForOrder } = useInventory()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ name: user?.name || '', phone: '', address: '', city: '', pincode: '' })
  const [method, setMethod] = useState('cod')
  const [paying, setPaying] = useState(false)
  const [paymentConfig, setPaymentConfig] = useState(USE_MOCK_DATA ? { enabled: false } : null)
  const [paymentConfigError, setPaymentConfigError] = useState('')
  const [pendingPayment, setPendingPayment] = useState(null)
  const [paymentFeedback, setPaymentFeedback] = useState('')

  const paymentMethods = [
    ...(USE_MOCK_DATA
      ? [{ id: 'razorpay', label: 'Razorpay (Demo)', desc: 'Simulated only — no real payment', icon: CreditCard }]
      : paymentConfig?.enabled
        ? [{ id: 'razorpay', label: 'Razorpay Test Mode', desc: 'Secure test checkout', icon: CreditCard }]
        : []),
    { id: 'cod', label: 'Cash on Delivery', desc: 'Pay when your pizza arrives', icon: Banknote },
  ]

  useEffect(() => {
    if (user?.name) setForm((current) => current.name ? current : { ...current, name: user.name })
  }, [user])

  useEffect(() => {
    if (USE_MOCK_DATA) return
    paymentService.getConfig()
      .then(setPaymentConfig)
      .catch((error) => {
        setPaymentConfig({ enabled: false })
        setPaymentConfigError(error.message || 'Online payment configuration is unavailable.')
      })
  }, [])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const valid =
    form.name.trim().length > 1 &&
    /^\d{10}$/.test(form.phone.replace(/\s/g, '')) &&
    form.address.trim().length > 5 &&
    form.city.trim().length > 1 &&
    /^\d{6}$/.test(form.pincode)

  if (items.length === 0) {
    return (
      <main className="pt-28 sm:pt-32">
        <div className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
          <h1 className="font-display text-3xl font-bold leading-tight text-cream sm:text-4xl">Checkout</h1>
          <div className="mt-10">
            <EmptyState
              icon={ShoppingBag}
              title="Nothing to check out"
              text="Your cart is empty. Add a pizza first, then come back."
              action={<Button to="/menu">Browse Menu</Button>}
            />
          </div>
        </div>
      </main>
    )
  }

  const orderDraft = () => ({
    customer: form.name.trim(),
    phone: form.phone,
    address: `${form.address}, ${form.city} - ${form.pincode}`,
    paymentMethod: method,
    items: items.map((item) => item.custom?.ids
      ? { custom: { ids: item.custom.ids }, qty: item.qty }
      : { id: item.id, qty: item.qty }),
  })

  const finishOrder = (order) => {
    if (USE_MOCK_DATA) consumeForOrder(items)
    clear()
    toast.success('Order placed successfully!')
    navigate(`/order-tracking?id=${order.id}`)
  }

  const confirmPayment = async (paymentResponse) => {
    setPaying(true)
    setPaymentFeedback('Verifying your payment securely…')
    try {
      const result = await paymentService.verifyPayment(paymentResponse)
      if (!result?.verified || !result.order?.id) throw new Error('Payment could not be confirmed yet.')
      recordOrder(result.order)
      setPendingPayment(null)
      setPaymentFeedback('')
      finishOrder(result.order)
    } catch (error) {
      setPendingPayment(paymentResponse)
      setPaymentFeedback('Payment response received but confirmation is pending. Do not pay again; retry confirmation below.')
      toast.error(error.message || 'Could not confirm payment. Please retry confirmation.')
    } finally {
      setPaying(false)
    }
  }

  const placeOrder = async (event) => {
    event.preventDefault()
    if (!valid) {
      toast.error('Please fill all delivery details correctly')
      return
    }
    const short = USE_MOCK_DATA ? findShortages(items) : []
    if (short.length) {
      toast.error(`${short.join(', ')} just ran out of stock. Please adjust your custom pizza.`)
      return
    }

    setPaying(true)
    setPaymentFeedback('')
    try {
      const draft = orderDraft()
      if (method === 'razorpay' && USE_MOCK_DATA) {
        const payment = await paymentService.createPaymentOrder(draft)
        await paymentService.verifyPayment({ paymentId: payment.id })
        finishOrder(await createOrder(draft))
        return
      }

      if (method === 'razorpay') {
        const idempotencyKey = crypto.randomUUID()
        const paymentOrder = await paymentService.createPaymentOrder(draft, idempotencyKey)
        try {
          await paymentService.loadCheckout()
          if (!window.Razorpay) throw new Error('Razorpay Checkout did not initialize.')
        } catch (error) {
          await paymentService.markFailed(paymentOrder.id, paymentOrder.cancellationToken).catch(() => {})
          throw error
        }

        let settled = false
        const cancelPayment = async (message) => {
          if (settled) return
          settled = true
          await paymentService.markFailed(paymentOrder.id, paymentOrder.cancellationToken).catch(() => {})
          setPaying(false)
          setPaymentFeedback('')
          if (message) toast.error(message)
        }
        const checkout = new window.Razorpay({
          key: paymentOrder.keyId,
          amount: paymentOrder.amount,
          currency: paymentOrder.currency,
          name: 'PIZZORA',
          description: 'Pizza order',
          order_id: paymentOrder.id,
          prefill: { name: form.name.trim(), contact: form.phone },
          theme: { color: '#e94b32' },
          handler: async (response) => {
            if (settled) return
            settled = true
            setPendingPayment(response)
            await confirmPayment(response)
          },
          modal: {
            ondismiss: () => cancelPayment('Payment cancelled. No order was placed.'),
          },
        })
        checkout.on('payment.failed', (response) => {
          const reason = response?.error?.description
          cancelPayment(reason || 'Payment failed. No order was placed.')
        })
        checkout.open()
        return
      }

      finishOrder(await createOrder(draft))
    } catch (error) {
      setPaymentFeedback('')
      toast.error(error.message || 'Could not place your order. Please try again.')
    } finally {
      if (method !== 'razorpay' || USE_MOCK_DATA) setPaying(false)
    }
  }

  const inputCls =
    'h-12 w-full rounded-xl border border-line bg-card px-4 text-sm text-cream placeholder:text-muted/60 outline-none transition-colors focus:border-accent'

  return (
    <main className="pt-28 sm:pt-32">
      <div className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-display text-3xl font-bold leading-tight text-cream sm:text-4xl">Checkout</h1>
          <DemoBadge />
        </div>
        <p className="mt-3 max-w-xl text-sm text-muted">
          {USE_MOCK_DATA
            ? <>This is a <strong className="text-cream">demo payment flow</strong> — no real money moves.</>
            : <>Your order is repriced and stock-checked by the backend. {paymentConfig?.enabled ? 'Razorpay is running in Test Mode.' : 'Cash on Delivery is available.'}</>}
        </p>

        <form onSubmit={placeOrder} className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            {/* Delivery address */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8"
            >
              <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-cream">
                <MapPin size={19} className="text-accent" /> Delivery Address
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Full name
                  </label>
                  <input required value={form.name} onChange={set('name')} placeholder="Aarav Mehta" className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Street address
                  </label>
                  <input required value={form.address} onChange={set('address')} placeholder="Flat 4B, Sunrise Apartments, Hill Road" className={inputCls} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    City
                  </label>
                  <input required value={form.city} onChange={set('city')} placeholder="Mumbai" className={inputCls} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Pincode
                  </label>
                  <input
                    required
                    value={form.pincode}
                    onChange={set('pincode')}
                    placeholder="400050"
                    inputMode="numeric"
                    maxLength={6}
                    className={inputCls}
                  />
                </div>
              </div>
            </motion.section>

            {/* Contact */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8"
            >
              <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-cream">
                <Phone size={19} className="text-accent" /> Contact Details
              </h2>
              <div className="mt-5">
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                  Phone number (10 digits)
                </label>
                <input
                  required
                  value={form.phone}
                  onChange={set('phone')}
                  placeholder="98200 11223"
                  inputMode="tel"
                  className={inputCls}
                />
                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                  <User size={12} /> The delivery partner may call this number.
                </p>
              </div>
            </motion.section>

            {/* Payment */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8"
            >
              <h2 className="flex items-center gap-2.5 font-display text-xl font-semibold text-cream">
                <CreditCard size={19} className="text-accent" /> Payment Method
              </h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {paymentMethods.map(({ id, label, desc, icon: Icon }) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => setMethod(id)}
                    className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                      method === id
                        ? 'border-accent bg-accent/10'
                        : 'border-line bg-card hover:border-accent/40'
                    }`}
                  >
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${method === id ? 'bg-accent text-cream' : 'bg-white/5 text-muted'}`}>
                      <Icon size={18} />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-cream">{label}</span>
                      <span className="mt-0.5 block text-xs text-muted">{desc}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                <Lock size={12} /> {USE_MOCK_DATA
                  ? 'Demo only — no card data is collected or stored.'
                  : paymentConfig?.enabled
                    ? 'Test payments only. Card details are handled by Razorpay Checkout.'
                    : paymentConfigError || 'Cash on Delivery is available. Online payment is not configured.'}
              </p>
            </motion.section>
          </div>

          {/* Summary */}
          <aside className="h-fit rounded-3xl border border-line bg-bg-secondary p-6 lg:sticky lg:top-28">
            <h2 className="font-display text-xl font-semibold text-cream">Order Summary</h2>
            <ul className="mt-5 space-y-4">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  <div className="size-12 shrink-0 overflow-hidden rounded-xl">
                    <PizzaImage src={i.image} alt={i.name} className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-cream">{i.name}</p>
                    <p className="text-xs text-muted">Qty {i.qty}</p>
                  </div>
                  <span className="text-sm font-semibold text-cream">{formatINR(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-semibold text-cream">{formatINR(totals.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Delivery fee</dt>
                <dd className={`font-semibold ${totals.delivery === 0 ? 'text-emerald-400' : 'text-cream'}`}>
                  {totals.delivery === 0 ? 'Free' : formatINR(totals.delivery)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Tax (5%)</dt>
                <dd className="font-semibold text-cream">{formatINR(totals.tax)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-4">
                <dt className="font-display text-lg font-semibold text-cream">Total</dt>
                <dd className="font-display text-xl font-bold text-accent-warm">
                  {formatINR(totals.total)}
                </dd>
              </div>
            </dl>
            {paymentFeedback && <p role="status" className="mt-4 text-sm text-accent-warm">{paymentFeedback}</p>}
            {pendingPayment ? (
              <Button type="button" full disabled={paying} onClick={() => confirmPayment(pendingPayment)} className="mt-6">
                {paying ? <><LoaderCircle size={16} className="animate-spin" /> Verifying…</> : 'Retry payment confirmation'}
              </Button>
            ) : (
              <Button type="submit" full disabled={paying || (method === 'razorpay' && !USE_MOCK_DATA && !paymentConfig?.enabled)} className="mt-6">
                {paying ? (
                  <><LoaderCircle size={16} className="animate-spin" /> {method === 'razorpay' ? 'Opening secure checkout…' : 'Placing order…'}</>
                ) : (
                  <><Lock size={15} /> {method === 'razorpay' ? 'Pay securely' : 'Place order'} · {formatINR(totals.total)}</>
                )}
              </Button>
            )}
            <Link to="/cart" className="mt-3 block text-center text-xs font-bold text-muted transition-colors hover:text-cream">
              Back to cart
            </Link>
          </aside>
        </form>
      </div>
    </main>
  )
}
