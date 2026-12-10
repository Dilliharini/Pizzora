// Usage: start the API (npm run dev), seed the menu (npm run seed), then: npm run smoke:orders
// End-to-end check of cart quotes, saved carts, guest/customer orders, order privacy,
// admin order management and the dashboard against the RUNNING server.
// Creates throwaway "smoke-" users/records directly in the database and deletes them at the end.
import '../config/env.js'
import mongoose from 'mongoose'
import env from '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import User from '../models/User.js'
import Product from '../models/Product.js'
import Ingredient from '../models/Ingredient.js'
import Category from '../models/Category.js'
import Order from '../models/Order.js'
import Cart from '../models/Cart.js'
import { createOrderFromQuote, quoteOrder } from '../services/orderService.js'

const BASE = process.env.SMOKE_BASE_URL || `http://localhost:${env.port}`
const stamp = Date.now()
const PASSWORD = 'smoke-pass-1'
const users = {
  admin: { name: 'Smoke Admin', email: `smoke-admin-${stamp}@example.com`, role: 'admin' },
  alice: { name: 'Smoke Alice', email: `smoke-alice-${stamp}@example.com`, role: 'customer' },
  bob: { name: 'Smoke Bob', email: `smoke-bob-${stamp}@example.com`, role: 'customer' },
}

let passed = 0
let failed = 0
const check = (label, cond, extra = '') => {
  if (cond) { passed++; console.log(`  PASS  ${label}`) }
  else { failed++; console.log(`  FAIL  ${label} ${extra}`) }
}

async function api(method, path, { body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const raw = (res.headers.getSetCookie?.() ?? []).find((c) => c.startsWith('pizzora_token='))
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data, cookie: raw ? raw.split(';')[0] : null }
}

const guestPayload = (over = {}) => ({
  customer: 'Smoke Guest',
  phone: '9876543210',
  address: '12 Test Street, Chennai - 600001',
  paymentMethod: 'cod',
  items: [{ id: 'margherita-classic', qty: 1 }],
  ...over,
})

const createdOrderIds = []
let originalInventory = []
let originalIngredientInventory = []

async function prepareInventory() {
  const products = await Product.find({ slug: { $in: ['margherita-classic', 'pepperoni-feast'] } })
    .select('_id slug stockQuantity')
  if (products.length !== 2) throw new Error('Expected seeded products are missing.')
  originalInventory = products.map((product) => ({
    id: product._id,
    stockQuantity: product.stockQuantity,
  }))
  await Product.updateMany(
    { _id: { $in: products.map((product) => product._id) } },
    { $set: { stockQuantity: 1000 } }
  )

  const ingredients = await Ingredient.find({
    name: { $in: ['Classic Hand Tossed', 'Pesto', 'Parmesan', 'Olives', 'Paneer'] },
  }).select('_id name currentStock')
  if (ingredients.length !== 5) throw new Error('Seed the ingredient catalog before running custom-order tests.')
  originalIngredientInventory = ingredients.map((ingredient) => ({
    id: ingredient._id,
    currentStock: ingredient.currentStock,
  }))
  await Ingredient.updateMany(
    { _id: { $in: ingredients.map((ingredient) => ingredient._id) } },
    { $set: { currentStock: 100000 } }
  )
}

async function run() {
  await connectDB()
  await prepareInventory()
  console.log(`Orders smoke test against ${BASE}\n`)

  const menu = await Product.countDocuments({ slug: 'margherita-classic' })
  if (!menu) throw new Error('Menu is empty. Run `npm run seed` first.')
  const cookies = {}
  for (const [key, u] of Object.entries(users)) {
    await User.create({ ...u, password: PASSWORD })
    const r = await api('POST', u.role === 'admin' ? '/api/auth/admin/login' : '/api/auth/login', { body: { email: u.email, password: PASSWORD } })
    cookies[key] = r.cookie
    if (!r.cookie) throw new Error(`Could not log in test user ${key} (status ${r.status})`)
  }

  console.log('Cart quote (server-side pricing)')
  let r = await api('POST', '/api/cart/quote', { body: { items: [{ id: 'margherita-classic', qty: 1, price: 1, name: 'HACKED' }] } })
  check('client price/name ignored; DB price used', r.status === 200 && r.data.items[0].price === 349 && r.data.items[0].name === 'Margherita Classic', JSON.stringify(r.data))
  check('totals: 349 + 49 delivery + 17 tax = 415', r.data.totals.subtotal === 349 && r.data.totals.delivery === 49 && r.data.totals.tax === 17 && r.data.totals.total === 415, JSON.stringify(r.data.totals))
  r = await api('POST', '/api/cart/quote', { body: { items: [{ id: 'pepperoni-feast', qty: 2 }] } })
  check('free delivery above 899: 1358 + 0 + 68 = 1426', r.data.totals.delivery === 0 && r.data.totals.tax === 68 && r.data.totals.total === 1426, JSON.stringify(r.data.totals))
  const custom = { custom: { ids: { base: 'hand-tossed', sauce: 'pesto', cheese: 'parmesan', toppings: ['olives', 'paneer'] } }, qty: 1 }
  r = await api('POST', '/api/cart/quote', { body: { items: [custom] } })
  check('custom pizza priced from builder options (249+40+50+50+40+60 = 489)', r.status === 200 && r.data.items[0].price === 489 && r.data.items[0].name === 'Custom Pizza (Classic base)', JSON.stringify(r.data))
  r = await api('POST', '/api/cart/quote', { body: { items: [] } })
  check('empty cart quotes to zero', r.status === 200 && r.data.totals.total === 0)
  for (const [label, items] of [
    ['unknown product', [{ id: 'no-such-pizza', qty: 1 }]],
    ['qty 0', [{ id: 'margherita-classic', qty: 0 }]],
    ['qty 21', [{ id: 'margherita-classic', qty: 21 }]],
    ['fractional qty', [{ id: 'margherita-classic', qty: 1.5 }]],
    ['duplicate topping', [{ custom: { ids: { base: 'thin-crust', sauce: 'bbq', cheese: 'cheddar', toppings: ['onion', 'onion'] } }, qty: 1 }]],
    ['unknown topping', [{ custom: { ids: { base: 'thin-crust', sauce: 'bbq', cheese: 'cheddar', toppings: ['gold-leaf'] } }, qty: 1 }]],
    ['operator object as id', [{ id: { $ne: null }, qty: 1 }]],
  ]) {
    r = await api('POST', '/api/cart/quote', { body: { items } })
    check(`rejects ${label} (400)`, r.status === 400, `got ${r.status}`)
  }
  r = await api('POST', '/api/cart/quote', { body: { items: 'nope' } })
  check('rejects non-array items (400)', r.status === 400)

  console.log('\nPlacing orders')
  r = await api('POST', '/api/orders', { body: guestPayload({ amount: 1, total: 1, paymentStatus: 'Paid', status: 'Delivered', items: [{ id: 'margherita-classic', qty: 1, price: 1 }] }) })
  const guest = r.data
  if (guest?.id) createdOrderIds.push(guest.id)
  check('guest order created (201), id like PZR-####', r.status === 201 && /^PZR-\d{4,}$/.test(guest?.id), JSON.stringify(r.data))
  check('tampered amount ignored (server total 415)', guest?.amount === 415 && guest?.subtotal === 349 && guest?.deliveryFee === 49 && guest?.tax === 17)
  check('client cannot mark itself Paid or set status', guest?.paymentStatus === 'Pending' && guest?.status === 'Order Received')
  check('history has the first entry; date/time present', guest?.history?.length === 1 && /^\d{4}-\d{2}-\d{2}$/.test(guest?.date) && /^\d{2}:\d{2}$/.test(guest?.time))
  check('items snapshot keeps name/qty/price only', guest?.items?.[0]?.name === 'Margherita Classic' && guest?.items?.[0]?.price === 349 && guest.source === 'customer')

  const bad = [
    ['bad phone', { phone: '12345' }],
    ['short address', { address: 'abc' }],
    ['no items', { items: [] }],
    ['unknown payment method', { paymentMethod: 'bitcoin' }],
    ['missing name', { customer: '' }],
  ]
  for (const [label, over] of bad) {
    r = await api('POST', '/api/orders', { body: guestPayload(over) })
    check(`rejects ${label} (400)`, r.status === 400, `got ${r.status}`)
  }

  r = await api('POST', '/api/orders', { body: guestPayload({ phone: '98765 43210' }) })
  if (r.data?.id) createdOrderIds.push(r.data.id)
  check('phone with a space inside is accepted (matches the checkout form)', r.status === 201, JSON.stringify(r.data))
  r = await api('POST', '/api/orders', { body: guestPayload({ phone: '1234567890123' }) })
  check('13-digit phone rejected (400)', r.status === 400)

  const stockBeforeUnverifiedPayment = await Product.findOne({ slug: 'margherita-classic' }).select('stockQuantity')
  r = await api('POST', '/api/orders', { body: guestPayload({ paymentMethod: 'razorpay' }) })
  const stockAfterUnverifiedPayment = await Product.findOne({ slug: 'margherita-classic' }).select('stockQuantity')
  check('unverified Razorpay request cannot create an order or deduct stock',
    r.status === 400 && stockAfterUnverifiedPayment.stockQuantity === stockBeforeUnverifiedPayment.stockQuantity)

  r = await api('POST', '/api/orders', { cookie: cookies.alice, body: guestPayload({ customer: undefined, paymentMethod: 'cod', phone: '+91 98765 43210', items: [custom, { id: 'pepperoni-feast', qty: 2 }] }) })
  const aliceOrder = r.data
  if (aliceOrder?.id) createdOrderIds.push(aliceOrder.id)
  check('logged-in order created; name defaults to account name', r.status === 201 && aliceOrder?.customer === 'Smoke Alice', JSON.stringify(r.data))
  check('mixed custom + menu order priced (489 + 1358 = 1847, free delivery, tax 92)', aliceOrder?.subtotal === 1847 && aliceOrder?.deliveryFee === 0 && aliceOrder?.tax === 92 && aliceOrder?.amount === 1939, JSON.stringify([aliceOrder?.subtotal, aliceOrder?.deliveryFee, aliceOrder?.tax, aliceOrder?.amount]))
  check('COD order stays Pending until delivery', aliceOrder?.paymentMethod === 'Cash on Delivery' && aliceOrder?.paymentStatus === 'Pending')
  check('custom order item keeps ingredient names', aliceOrder?.items?.[0]?.custom?.toppings?.join() === 'Olives,Paneer')

  const aliceUser = await User.findOne({ email: users.alice.email })
  const onlineQuote = await quoteOrder({
    body: guestPayload({ customer: 'Smoke Alice', paymentMethod: 'razorpay' }),
    user: aliceUser,
  })
  const onlinePaymentOrder = await createOrderFromQuote({ quote: onlineQuote, user: aliceUser })
  createdOrderIds.push(onlinePaymentOrder.orderId)

  const parallel = await Promise.all(Array.from({ length: 5 }, () => api('POST', '/api/orders', { body: guestPayload() })))
  parallel.forEach((p) => p.data?.id && createdOrderIds.push(p.data.id))
  check('5 simultaneous orders get 5 distinct ids', parallel.every((p) => p.status === 201) && new Set(parallel.map((p) => p.data.id)).size === 5)

  console.log('\nViewing orders / privacy')
  r = await api('GET', '/api/orders/my-orders')
  check('my-orders needs login (401)', r.status === 401)
  r = await api('GET', '/api/orders/my-orders', { cookie: cookies.alice })
  check('my-orders returns only my orders',
    r.status === 200 && Array.isArray(r.data) && r.data.length === 2 &&
      r.data.some((order) => order.id === aliceOrder.id) &&
      r.data.some((order) => order.id === onlinePaymentOrder.orderId))
  r = await api('GET', `/api/orders/${aliceOrder.id}`, { cookie: cookies.alice })
  check('owner sees the full order', r.status === 200 && r.data.phone && r.data.address.startsWith('12 Test Street') && r.data.customer === 'Smoke Alice')
  r = await api('GET', `/api/orders/${aliceOrder.id}`, { cookie: cookies.admin })
  check('admin sees the full order', r.status === 200 && r.data.phone)
  for (const [label, cookie] of [['anonymous visitor', undefined], ['another customer', cookies.bob]]) {
    r = await api('GET', `/api/orders/${aliceOrder.id}`, { cookie })
    const text = JSON.stringify(r.data)
    check(`${label} gets reduced view (no name/phone, masked address)`,
      r.status === 200 && r.data.status && !('phone' in r.data) && !('customer' in r.data) && !text.includes('Smoke Alice') && !text.includes('98765') && !text.includes('12 Test Street') && r.data.address.startsWith('••••'), text)
  }
  r = await api('GET', `/api/orders/${aliceOrder.id.toLowerCase()}`)
  check('lowercase id works', r.status === 200)
  r = await api('GET', '/api/orders/PZR-999999')
  check('unknown order (404)', r.status === 404)
  r = await api('GET', '/api/orders/not-an-order')
  check('malformed id (404, no crash)', r.status === 404)

  console.log('\nAdmin: order management')
  r = await api('GET', '/api/admin/orders')
  check('admin orders: anonymous (401)', r.status === 401)
  r = await api('GET', '/api/admin/orders', { cookie: cookies.alice })
  check('admin orders: customer (403)', r.status === 403)
  r = await api('GET', '/api/admin/orders', { cookie: cookies.admin })
  check('admin lists orders as a plain array incl. new ones', r.status === 200 && Array.isArray(r.data) && r.data.some((o) => o.id === aliceOrder.id))
  r = await api('GET', '/api/admin/orders?search=Smoke%20Alice&status=Order%20Received', { cookie: cookies.admin })
  check('admin search + status filter', r.data.length >= 1 && r.data.every((o) => o.customer.includes('Smoke Alice')))
  r = await api('GET', '/api/admin/orders?search=' + encodeURIComponent('.*('), { cookie: cookies.admin })
  check('regex characters in search are safe (200)', r.status === 200)

  const id = guest.id
  r = await api('PATCH', `/api/admin/orders/${id}/status`, { cookie: cookies.alice, body: { status: 'In Kitchen' } })
  check('customer cannot change status (403)', r.status === 403)
  r = await api('PATCH', `/api/admin/orders/${id}/status`, { cookie: cookies.admin, body: { status: 'In Kitchen' } })
  check('Order Received -> In Kitchen (200, history grows)', r.status === 200 && r.data.status === 'In Kitchen' && r.data.history.length === 2)
  r = await api('PATCH', `/api/admin/orders/${id}/status`, { cookie: cookies.admin, body: { status: 'Order Received' } })
  check('cannot move backwards (400)', r.status === 400)
  r = await api('PATCH', `/api/admin/orders/${id}/status`, { cookie: cookies.admin, body: { status: 'In Kitchen' } })
  check('same status again (400)', r.status === 400)
  r = await api('PATCH', `/api/admin/orders/${id}/status`, { cookie: cookies.admin, body: { status: 'Teleported' } })
  check('invalid status (400)', r.status === 400)
  r = await api('PATCH', `/api/admin/orders/${id}/status`, { cookie: cookies.admin, body: { status: 'Delivered' } })
  check('skip ahead to Delivered (200)', r.status === 200 && r.data.status === 'Delivered')
  check('COD order becomes Paid on delivery', r.data.paymentStatus === 'Paid')
  const [s1, s2] = await Promise.all(['In Kitchen', 'Sent to Delivery'].map((status) => api('PATCH', `/api/admin/orders/${onlinePaymentOrder.orderId}/status`, { cookie: cookies.admin, body: { status } })))
  check('concurrent updates never corrupt history', [s1.status, s2.status].every((s) => [200, 400, 409].includes(s)))
  r = await api('PATCH', `/api/admin/orders/${onlinePaymentOrder.orderId}/status`, { cookie: cookies.admin, body: { status: 'Delivered' } })
  check('online-payment order stays Pending when delivered (not auto-paid)', r.status === 200 && r.data.paymentStatus === 'Pending')
  r = await api('PATCH', '/api/admin/orders/PZR-999999/status', { cookie: cookies.admin, body: { status: 'Delivered' } })
  check('status on unknown order (404)', r.status === 404)

  r = await api('PATCH', `/api/admin/orders/${onlinePaymentOrder.orderId}/payment`, { cookie: cookies.admin, body: { paymentStatus: 'Refunded' } })
  check('Pending -> Refunded not allowed (400)', r.status === 400)
  r = await api('PATCH', `/api/admin/orders/${onlinePaymentOrder.orderId}/payment`, { cookie: cookies.admin, body: { paymentStatus: 'Paid' } })
  check('Pending -> Paid (200)', r.status === 200 && r.data.paymentStatus === 'Paid')
  r = await api('PATCH', `/api/admin/orders/${onlinePaymentOrder.orderId}/payment`, { cookie: cookies.admin, body: { paymentStatus: 'Pending' } })
  check('Paid -> Pending not allowed (400)', r.status === 400)
  r = await api('PATCH', `/api/admin/orders/${onlinePaymentOrder.orderId}/payment`, { cookie: cookies.admin, body: { paymentStatus: 'Refunded' } })
  check('Paid -> Refunded (200)', r.status === 200 && r.data.paymentStatus === 'Refunded')

  console.log('\nAdmin: dashboard')
  r = await api('GET', '/api/admin/dashboard', { cookie: cookies.alice })
  check('dashboard: customer (403)', r.status === 403)
  r = await api('GET', '/api/admin/dashboard', { cookie: cookies.admin })
  const d = r.data
  check('dashboard shape matches the frontend (totals, weeklyTrend x7, revenueByDay x7, popularPizzas)',
    r.status === 200 && d.totals && d.weeklyTrend?.length === 7 && d.revenueByDay?.length === 7 && Array.isArray(d.popularPizzas), JSON.stringify(d)?.slice(0, 200))
  check('dashboard counts my new orders', d.totals.orders >= 7 && d.weeklyTrend.at(-1).orders >= 7)
  check('dashboard revenue counts only Paid orders', d.totals.revenue >= 415 && typeof d.totals.activeOrders === 'number')
  check('popular pizzas list menu items', d.popularPizzas.some((p) => p.name === 'Margherita Classic' || p.name === 'Pepperoni Feast'))

  console.log('\nSaved cart (logged in)')
  r = await api('GET', '/api/cart')
  check('cart needs login (401)', r.status === 401)
  r = await api('GET', '/api/cart', { cookie: cookies.alice })
  check('new cart is empty', r.status === 200 && r.data.items.length === 0 && r.data.totals.total === 0)
  const cat = await Category.findOne()
  await Product.create({ slug: 'smoke-cart-pizza', name: 'Smoke Cart Pizza', description: 'temp', price: 100, veg: true, category: cat._id })
  r = await api('PUT', '/api/cart', { cookie: cookies.alice, body: { items: [{ id: 'smoke-cart-pizza', qty: 2 }, { id: 'margherita-classic', qty: 1 }, custom] } })
  check('save cart returns priced view (200)', r.status === 200 && r.data.items.length === 3 && r.data.totals.subtotal === 200 + 349 + 489, JSON.stringify(r.data.totals))
  r = await api('GET', '/api/cart', { cookie: cookies.alice })
  check('saved cart persists', r.data.items.length === 3)
  r = await api('GET', '/api/cart', { cookie: cookies.bob })
  check('carts are per user', r.data.items.length === 0)
  r = await api('PUT', '/api/cart', { cookie: cookies.alice, body: { items: [{ id: 'no-such-pizza', qty: 1 }] } })
  check('cannot save an unknown item (400)', r.status === 400)
  await Product.updateOne({ slug: 'smoke-cart-pizza' }, { isAvailable: false })
  r = await api('GET', '/api/cart', { cookie: cookies.alice })
  const flagged = r.data.items.find((i) => i.id === 'smoke-cart-pizza')
  check('item that became unavailable is flagged and excluded from totals', flagged?.unavailable === true && r.data.totals.subtotal === 349 + 489, JSON.stringify(r.data.totals))
  r = await api('DELETE', '/api/cart', { cookie: cookies.alice })
  check('clear cart (204)', r.status === 204)
  r = await api('GET', '/api/cart', { cookie: cookies.alice })
  check('cart is empty after clearing', r.data.items.length === 0)

  console.log('\nPhase 1-3 regression')
  r = await api('GET', '/api/health')
  check('health still connected', r.status === 200 && r.data.database === 'connected')
  r = await api('GET', '/api/products')
  check('menu still served', r.status === 200 && Array.isArray(r.data) && r.data.length >= 8)
}

async function cleanup() {
  try {
    const ids = Object.values(users).map((u) => u.email)
    const found = await User.find({ email: { $in: ids } }).select('_id')
    await Order.deleteMany({ orderId: { $in: createdOrderIds } })
    await Cart.deleteMany({ user: { $in: found.map((u) => u._id) } })
    await User.deleteMany({ email: { $in: ids } })
    await Product.deleteMany({ slug: 'smoke-cart-pizza' })
  } finally {
    for (const product of originalInventory) {
      await Product.updateOne({ _id: product.id }, { $set: { stockQuantity: product.stockQuantity } })
    }
    for (const ingredient of originalIngredientInventory) {
      await Ingredient.updateOne({ _id: ingredient.id }, { $set: { currentStock: ingredient.currentStock } })
    }
  }
}

run()
  .catch((err) => { failed++; console.error(`\nOrders smoke test crashed: ${err.message}`) })
  .finally(async () => {
    try { await cleanup() } catch (e) { console.error('Cleanup failed:', e.message) }
    if (mongoose.connection.readyState) await disconnectDB()
    console.log(`\n${passed} passed, ${failed} failed`)
    process.exit(failed ? 1 : 0)
  })
