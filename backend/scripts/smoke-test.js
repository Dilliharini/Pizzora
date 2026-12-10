// Usage: start the API (npm run dev), seed the menu (npm run seed), then: npm run smoke
// End-to-end check of auth, users, categories and products against the RUNNING server.
// It creates throwaway users/records (names start with "smoke-") and deletes them at the end.
// Note: it makes ~6 deliberately failing auth calls; the brute-force limiter allows 10 per
// 15 minutes per IP, so if you re-run it repeatedly, restart the server to reset the counter.
import '../config/env.js'
import mongoose from 'mongoose'
import env from '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import User from '../models/User.js'
import Product from '../models/Product.js'
import Category from '../models/Category.js'
import Order from '../models/Order.js'

const BASE = process.env.SMOKE_BASE_URL || `http://localhost:${env.port}`
const stamp = Date.now()
const smokeOrderId = `PZR-SMOKE-${stamp}`
const customer = { name: 'Smoke Customer', email: `smoke-${stamp}@example.com`, password: 'smoke-pass-1' }
const customer2 = { name: 'Smoke Two', email: `smoke2-${stamp}@example.com`, password: 'smoke-pass-2' }

let passed = 0
let failed = 0
const check = (label, cond, extra = '') => {
  if (cond) { passed++; console.log(`  PASS  ${label}`) }
  else { failed++; console.log(`  FAIL  ${label} ${extra}`) }
}

async function api(method, path, { body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const setCookie = res.headers.getSetCookie?.() ?? []
  const raw = setCookie.find((c) => c.startsWith('pizzora_token='))
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: res.status, data, raw, cookie: raw ? raw.split(';')[0] : null }
}

async function run() {
  await connectDB()
  console.log(`Smoke test against ${BASE}\n`)

  console.log('Health')
  let r = await api('GET', '/api/health')
  check('database connected', r.status === 200 && r.data?.database === 'connected', JSON.stringify(r.data))

  console.log('\nAuth: register / login / session')
  r = await api('POST', '/api/auth/register', { body: { name: 'x', email: 'bad', password: '1' } })
  check('register rejects invalid input (400)', r.status === 400 && Array.isArray(r.data?.details))
  r = await api('POST', '/api/auth/register', { body: { ...customer, role: 'admin' } })
  check('register succeeds (201)', r.status === 201, JSON.stringify(r.data))
  check('role cannot be self-assigned (customer)', r.data?.user?.role === 'customer')
  check('response never contains password', r.data && !JSON.stringify(r.data).includes('password'))
  check('session cookie is HttpOnly', /httponly/i.test(r.raw || ''))
  const custCookie = r.cookie
  check('password stored hashed in DB', (await User.findOne({ email: customer.email }).select('+password'))?.password?.startsWith('$2'))
  r = await api('POST', '/api/auth/register', { body: customer })
  check('duplicate email rejected (409)', r.status === 409)
  r = await api('GET', '/api/auth/me', { cookie: custCookie })
  check('GET /auth/me with cookie (200)', r.status === 200 && r.data?.user?.email === customer.email)
  r = await api('GET', '/api/auth/me')
  check('GET /auth/me without cookie (401)', r.status === 401)
  r = await api('POST', '/api/auth/login', { body: { email: customer.email, password: 'wrong-password' } })
  check('wrong password (401, generic)', r.status === 401 && r.data?.message === 'Invalid email or password')
  r = await api('POST', '/api/auth/login', { body: { email: { $gt: '' }, password: { $gt: '' } } })
  check('NoSQL operator injection rejected (400)', r.status === 400)
  r = await api('POST', '/api/auth/login', { body: { email: customer.email.toUpperCase(), password: customer.password } })
  check('login succeeds, email case-insensitive (200)', r.status === 200 && !!r.cookie)
  r = await api('POST', '/api/auth/admin/login', { body: { email: customer.email, password: customer.password } })
  check('customer cannot use admin login (403)', r.status === 403)

  console.log('\nUsers')
  r = await api('PATCH', '/api/users/me', { cookie: custCookie, body: { name: 'Smoke Renamed', phone: '+91 98765 43210' } })
  check('update profile (200)', r.status === 200 && r.data?.user?.name === 'Smoke Renamed')
  r = await api('PATCH', '/api/users/me', { cookie: custCookie, body: { role: 'admin' } })
  check('role cannot be changed via profile update', r.status === 200 && r.data?.user?.role === 'customer')
  r = await api('PATCH', '/api/users/me/password', { cookie: custCookie, body: { currentPassword: 'nope', newPassword: 'smoke-pass-new' } })
  check('change password: wrong current rejected (401)', r.status === 401)
  r = await api('PATCH', '/api/users/me/password', { cookie: custCookie, body: { currentPassword: customer.password, newPassword: 'smoke-pass-new' } })
  check('change password (200)', r.status === 200)
  r = await api('POST', '/api/auth/login', { body: { email: customer.email, password: customer.password } })
  check('old password no longer works (401)', r.status === 401)
  r = await api('GET', '/api/users', { cookie: custCookie })
  check('customer cannot list users (403)', r.status === 403)
  r = await api('GET', '/api/users')
  check('anonymous cannot list users (401)', r.status === 401)
  r = await api('POST', '/api/auth/logout')
  check('logout clears cookie (200)', r.status === 200 && /pizzora_token=;/.test(r.raw || ''))

  console.log('\nMenu: public reads')
  r = await api('GET', '/api/products')
  const total = Array.isArray(r.data) ? r.data.length : -1
  check('GET /products returns an array', Array.isArray(r.data), JSON.stringify(r.data)?.slice(0, 120))
  if (total > 0) {
    const p = r.data[0]
    check('product has frontend shape (id, name, price, category string, veg, tags)',
      p.id && p.name && typeof p.price === 'number' && typeof p.category === 'string' && typeof p.veg === 'boolean' && Array.isArray(p.tags) && !('_id' in p) && !('slug' in p))
    r = await api('GET', '/api/products?veg=true')
    check('veg=true filter', r.data.length > 0 && r.data.every((x) => x.veg))
    r = await api('GET', '/api/products?category=Non-Veg')
    check('category filter by name', r.data.length > 0 && r.data.every((x) => x.category === 'Non-Veg'))
    r = await api('GET', '/api/products?category=non-veg')
    check('category filter by slug', r.data.length > 0)
    r = await api('GET', '/api/products?search=paneer')
    check('search', r.data.length > 0)
    r = await api('GET', '/api/products?search=' + encodeURIComponent('.*('))
    check('regex characters in search are safe (200)', r.status === 200)
    r = await api('GET', '/api/products?sort=price_asc')
    check('sort price_asc', r.data.every((x, i, a) => i === 0 || a[i - 1].price <= x.price))
    r = await api('GET', '/api/products/margherita-classic')
    check('GET /products/:id by slug', r.status === 200 && r.data?.id === 'margherita-classic')
  } else {
    console.log('  SKIP  menu is empty: run `npm run seed` first (product filter checks skipped)')
  }
  r = await api('GET', '/api/products/does-not-exist')
  check('unknown product (404)', r.status === 404)
  r = await api('GET', '/api/products/builder-options')
  check('builder-options groups', r.status === 200 && ['bases', 'sauces', 'cheeses', 'toppings'].every((k) => Array.isArray(r.data?.[k])) && r.data.customBasePrice === 249)
  r = await api('GET', '/api/categories')
  check('GET /categories array', r.status === 200 && Array.isArray(r.data))

  console.log('\nMenu: admin writes')
  r = await api('POST', '/api/products', { cookie: custCookie, body: {} })
  check('customer cannot create product (403)', r.status === 403 || r.status === 401)
  await User.updateOne({ email: customer.email }, { role: 'admin' }) // promote the throwaway user directly in the DB
  r = await api('POST', '/api/auth/admin/login', { body: { email: customer.email, password: 'smoke-pass-new' } })
  check('admin login (200)', r.status === 200 && r.data?.user?.role === 'admin')
  const adminCookie = r.cookie
  r = await api('POST', '/api/categories', { cookie: adminCookie, body: { name: 'Smoke Category' } })
  check('create category (201)', r.status === 201 && r.data?.id === 'smoke-category', JSON.stringify(r.data))
  r = await api('POST', '/api/categories', { cookie: adminCookie, body: { name: 'smoke category' } })
  check('duplicate category name (409)', r.status === 409)
  r = await api('POST', '/api/products', { cookie: adminCookie, body: { name: 'Smoke Pizza', description: 'Test', price: -5, veg: true, category: 'Smoke Category' } })
  check('create product: invalid price rejected (400)', r.status === 400)
  r = await api('POST', '/api/products', { cookie: adminCookie, body: { name: 'Smoke Pizza', description: 'Test pizza', price: 123, veg: true, category: 'smoke-category', tags: ['Test'], stockQuantity: 13, lowStockThreshold: 4 } })
  check('create product (201)', r.status === 201 && r.data?.id === 'smoke-pizza' && r.data?.category === 'Smoke Category', JSON.stringify(r.data))
  const createdProduct = await Product.findOne({ slug: 'smoke-pizza' })
  check('create product initializes submitted inventory', createdProduct?.stockQuantity === 13 && createdProduct?.lowStockThreshold === 4)
  r = await api('POST', '/api/products', { cookie: adminCookie, body: { name: 'Smoke Pizza', description: 'dup', price: 1, veg: true, category: 'smoke-category' } })
  check('duplicate product slug (409)', r.status === 409)
  r = await api('PATCH', '/api/products/smoke-pizza', { cookie: adminCookie, body: { price: 150, isAvailable: false } })
  check('update product (200)', r.status === 200 && r.data?.price === 150 && r.data?.isAvailable === false)
  const updatedProduct = await Product.findOne({ slug: 'smoke-pizza' })
  check('product edit preserves inventory unless stock is submitted',
    updatedProduct?.stockQuantity === 13 && updatedProduct?.lowStockThreshold === 4)
  r = await api('PATCH', '/api/products/smoke-pizza', {
    cookie: adminCookie,
    body: { stockQuantity: 17, lowStockThreshold: 6 },
  })
  const explicitlyUpdatedProduct = await Product.findOne({ slug: 'smoke-pizza' })
  check('admin can explicitly update stock through product editing',
    r.status === 200 && explicitlyUpdatedProduct?.stockQuantity === 17 && explicitlyUpdatedProduct?.lowStockThreshold === 6)
  r = await api('GET', '/api/products/smoke-pizza')
  check('unavailable product hidden from public (404)', r.status === 404)
  r = await api('GET', '/api/products?includeUnavailable=true')
  check('public cannot see unavailable via flag', !r.data.some((p) => p.id === 'smoke-pizza'))
  r = await api('GET', '/api/products?includeUnavailable=true', { cookie: adminCookie })
  check('admin sees unavailable products', r.data.some((p) => p.id === 'smoke-pizza'))
  const adminProduct = r.data.find((p) => p.id === 'smoke-pizza')
  check('admin product listing includes inventory fields',
    adminProduct?.stockQuantity === 17 && adminProduct?.lowStockThreshold === 6)
  r = await api('GET', '/api/admin/inventory', { cookie: adminCookie })
  check('new product is available through inventory management',
    r.status === 200 && r.data.some((p) => p.slug === 'smoke-pizza' && p.stockQuantity === 17))
  r = await api('DELETE', '/api/categories/smoke-category', { cookie: adminCookie })
  check('cannot delete category that has products (409)', r.status === 409)
  await Order.create({
    orderId: smokeOrderId,
    customer: 'Smoke Order Customer',
    phone: '9876543210',
    address: '12 Test Street, Chennai - 600001',
    items: [{ product: 'smoke-pizza', name: 'Smoke Pizza', qty: 1, price: 150 }],
    subtotal: 150,
    deliveryFee: 0,
    tax: 0,
    amount: 150,
    paymentMethod: 'Cash on Delivery',
  })
  r = await api('DELETE', '/api/products/smoke-pizza', { cookie: adminCookie })
  check('deactivate product (204)', r.status === 204)
  const deactivatedProduct = await Product.findOne({ slug: 'smoke-pizza' })
  const preservedOrder = await Order.findOne({ orderId: smokeOrderId })
  check('deactivation preserves product and its stock',
    deactivatedProduct?.isAvailable === false && deactivatedProduct.stockQuantity === 17)
  check('deactivation preserves existing order product references',
    preservedOrder?.items[0]?.product === 'smoke-pizza')
  await Order.deleteOne({ orderId: smokeOrderId })
  r = await api('DELETE', '/api/categories/smoke-category', { cookie: adminCookie })
  check('category remains protected while deactivated product exists (409)', r.status === 409)
  await Product.deleteOne({ slug: 'smoke-pizza' })
  r = await api('DELETE', '/api/categories/smoke-category', { cookie: adminCookie })
  check('delete category after test product cleanup (204)', r.status === 204)

  console.log('\nAdmin: user management')
  r = await api('GET', '/api/users?search=smoke', { cookie: adminCookie })
  check('admin lists users (200)', r.status === 200 && r.data?.users?.some((u) => u.email === customer.email) && !JSON.stringify(r.data).includes('"password"'))
  r = await api('POST', '/api/auth/register', { body: customer2 })
  const c2Cookie = r.cookie
  const c2Id = r.data?.user?.id
  r = await api('PATCH', `/api/users/${c2Id}/status`, { cookie: adminCookie, body: { isActive: false } })
  check('admin deactivates a user (200)', r.status === 200 && r.data?.user?.isActive === false)
  r = await api('GET', '/api/auth/me', { cookie: c2Cookie })
  check('deactivated user session stops working immediately (401)', r.status === 401)
  r = await api('GET', '/api/users/not-an-id', { cookie: adminCookie })
  check('invalid id handled cleanly (400)', r.status === 400)
  r = await api('PATCH', `/api/users/${(await User.findOne({ email: customer.email }))._id}/status`, { cookie: adminCookie, body: { isActive: false } })
  check('admin cannot deactivate self (400)', r.status === 400)

  console.log('\nSecurity headers / misc')
  r = await api('POST', '/api/auth/forgot-password', { body: { email: customer.email } })
  check('forgot-password honestly reports not implemented (501)', r.status === 501)
}

async function cleanup() {
  await Order.deleteOne({ orderId: smokeOrderId })
  await User.deleteMany({ email: { $in: [customer.email, customer2.email] } })
  await Product.deleteMany({ slug: 'smoke-pizza' })
  await Category.deleteMany({ slug: 'smoke-category' })
}

run()
  .catch((err) => { failed++; console.error(`\nSmoke test crashed: ${err.message}`) })
  .finally(async () => {
    try { await cleanup() } catch (e) { console.error('Cleanup failed:', e.message) }
    if (mongoose.connection.readyState) await disconnectDB()
    console.log(`\n${passed} passed, ${failed} failed`)
    process.exit(failed ? 1 : 0)
  })
