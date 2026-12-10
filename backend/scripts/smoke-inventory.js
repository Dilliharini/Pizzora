import '../config/env.js'
import mongoose from 'mongoose'
import env from '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import Category from '../models/Category.js'
import BuilderOption from '../models/BuilderOption.js'
import Ingredient from '../models/Ingredient.js'
import Order from '../models/Order.js'
import Product from '../models/Product.js'
import User from '../models/User.js'
import { createOrderFromQuote, quoteOrder } from '../services/orderService.js'

const BASE = process.env.SMOKE_BASE_URL || `http://localhost:${env.port}`
const stamp = Date.now()
const slug = `inventory-smoke-${stamp}`
const password = 'inventory-smoke-pass'
const adminEmail = `inventory-smoke-admin-${stamp}@example.com`
const customerEmail = `inventory-smoke-customer-${stamp}@example.com`
const createdOrderIds = []
const createdIngredientIds = []
const createdBuilderOptionIds = []
let ingredientFixtures = {}

let passed = 0
let failed = 0
let product
const check = (label, condition, extra = '') => {
  if (condition) {
    passed++
    console.log(`  PASS  ${label}`)
  } else {
    failed++
    console.log(`  FAIL  ${label} ${extra}`)
  }
}

async function api(method, path, { body, cookie } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const rawCookie = (response.headers.getSetCookie?.() ?? [])
    .find((value) => value.startsWith('pizzora_token='))
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return {
    status: response.status,
    data,
    cookie: rawCookie ? rawCookie.split(';')[0] : null,
  }
}

const orderPayload = (qty) => ({
  customer: 'Inventory Smoke',
  phone: '9876543210',
  address: '12 Test Street, Chennai - 600001',
  paymentMethod: 'cod',
  items: [{ id: slug, qty }],
})

const customOrderPayload = (qty = 1) => ({
  customer: 'Inventory Smoke Custom',
  phone: '9876543210',
  address: '12 Test Street, Chennai - 600001',
  paymentMethod: 'cod',
  items: [{
    qty,
    custom: {
      ids: {
        base: ingredientFixtures.baseOptionId,
        sauce: ingredientFixtures.sauceOptionId,
        cheese: ingredientFixtures.cheeseOptionId,
        toppings: [ingredientFixtures.vegetableOptionId],
      },
    },
  }],
})

async function createIngredientFixtures(adminCookie) {
  const fixtures = [
    { key: 'base', type: 'base', name: `Inventory Smoke Base ${Date.now()}`, category: 'Pizza Base', unit: 'pieces', currentStock: 10, lowStockThreshold: 2, usagePerPizza: 1 },
    { key: 'sauce', type: 'sauce', name: `Inventory Smoke Sauce ${Date.now()}`, category: 'Sauce', unit: 'millilitres', currentStock: 50, lowStockThreshold: 10, usagePerPizza: 5 },
    { key: 'cheese', type: 'cheese', name: `Inventory Smoke Cheese ${Date.now()}`, category: 'Cheese', unit: 'grams', currentStock: 100, lowStockThreshold: 20, usagePerPizza: 10 },
    { key: 'vegetable', type: 'topping', name: `Inventory Smoke Vegetable ${Date.now()}`, category: 'Vegetables', unit: 'grams', currentStock: 40, lowStockThreshold: 5, usagePerPizza: 4 },
  ]
  const created = {}
  for (const fixture of fixtures) {
    const response = await api('POST', '/api/admin/ingredients', {
      cookie: adminCookie,
      body: {
        name: fixture.name,
        category: fixture.category,
        unit: fixture.unit,
        currentStock: fixture.currentStock,
        lowStockThreshold: fixture.lowStockThreshold,
        usagePerPizza: fixture.usagePerPizza,
      },
    })
    check(`admin creates ${fixture.category} ingredient`, response.status === 201 && response.data?.id)
    if (!response.data?.id) throw new Error(`Could not create ${fixture.category} fixture`)
    createdIngredientIds.push(response.data.id)
    created[fixture.key] = { ...fixture, id: response.data.id }
  }

  const ids = {
    base: `inventory-base-${Date.now()}`,
    sauce: `inventory-sauce-${Date.now()}`,
    cheese: `inventory-cheese-${Date.now()}`,
    vegetable: `inventory-vegetable-${Date.now()}`,
  }
  ingredientFixtures = {
    ...created,
    baseOptionId: ids.base,
    sauceOptionId: ids.sauce,
    cheeseOptionId: ids.cheese,
    vegetableOptionId: ids.vegetable,
  }
  for (const fixture of fixtures) {
    const optionId = ids[fixture.key]
    const option = await BuilderOption.create({
      type: fixture.type,
      optionId,
      name: fixture.name,
      price: 0,
      ingredient: created[fixture.key].id,
    })
    createdBuilderOptionIds.push(option._id)
  }
  return created
}

async function run() {
  await connectDB()
  const category = await Category.findOne()
  if (!category) throw new Error('Seed a category before running inventory tests.')
  product = await Product.create({
    slug,
    name: 'Inventory Smoke Pizza',
    description: 'Temporary inventory test fixture',
    price: 100,
    veg: true,
    category: category._id,
    stockQuantity: 3,
    lowStockThreshold: 2,
  })
  await User.create({ name: 'Inventory Smoke Admin', email: adminEmail, password, role: 'admin' })
  await User.create({ name: 'Inventory Smoke Customer', email: customerEmail, password })

  const adminLogin = await api('POST', '/api/auth/admin/login', {
    body: { email: adminEmail, password },
  })
  const customerLogin = await api('POST', '/api/auth/login', {
    body: { email: customerEmail, password },
  })
  if (!adminLogin.cookie || !customerLogin.cookie) {
    throw new Error('Could not authenticate inventory test accounts.')
  }
  const adminCookie = adminLogin.cookie
  const customerCookie = customerLogin.cookie
  let result

  console.log('\nIngredient API permissions and CRUD')
  result = await api('GET', '/api/admin/ingredients')
  check('ingredients require authentication (401)', result.status === 401)
  result = await api('GET', '/api/admin/ingredients', { cookie: customerCookie })
  check('ingredients are admin-only (403)', result.status === 403)
  result = await api('POST', '/api/admin/ingredients', { cookie: customerCookie, body: {} })
  check('customer cannot create ingredients (403)', result.status === 403)
  await createIngredientFixtures(adminCookie)
  result = await api('GET', '/api/admin/ingredients', { cookie: adminCookie })
  check('admin lists ingredients', result.status === 200 && result.data.some((item) => item.id === ingredientFixtures.base.id))
  result = await api('GET', `/api/admin/ingredients/${ingredientFixtures.base.id}`, { cookie: adminCookie })
  check('admin reads an ingredient by id', result.status === 200 && result.data.name === ingredientFixtures.base.name)
  result = await api('POST', '/api/admin/ingredients', {
    cookie: adminCookie,
    body: {
      name: ingredientFixtures.base.name.toLowerCase(),
      category: ingredientFixtures.base.category,
      unit: ingredientFixtures.base.unit,
      currentStock: ingredientFixtures.base.currentStock,
      lowStockThreshold: ingredientFixtures.base.lowStockThreshold,
      usagePerPizza: ingredientFixtures.base.usagePerPizza,
    },
  })
  check('duplicate ingredient names are rejected case-insensitively (409)', result.status === 409)
  result = await api('PATCH', `/api/admin/ingredients/${ingredientFixtures.base.id}`, {
    cookie: adminCookie,
    body: { lowStockThreshold: 3 },
  })
  check('ingredient update succeeds (200)', result.status === 200 && result.data.lowStockThreshold === 3)
  result = await api('PATCH', `/api/admin/ingredients/${ingredientFixtures.base.id}/stock`, {
    cookie: adminCookie,
    body: { currentStock: -1 },
  })
  check('negative ingredient stock is rejected (400)', result.status === 400)
  result = await api('PATCH', `/api/admin/ingredients/${ingredientFixtures.base.id}/threshold`, {
    cookie: adminCookie,
    body: { lowStockThreshold: 10 },
  })
  check('dedicated threshold endpoint updates the threshold', result.status === 200 && result.data.lowStockThreshold === 10)
  result = await api('GET', '/api/admin/ingredients/low-stock', { cookie: adminCookie })
  check('low-stock list includes an ingredient exactly at threshold',
    result.status === 200 && result.data.some((item) => item.id === ingredientFixtures.base.id && item.currentStock === item.lowStockThreshold))
  result = await api('PATCH', `/api/admin/ingredients/${ingredientFixtures.vegetable.id}/stock`, {
    cookie: adminCookie,
    body: { currentStock: 0 },
  })
  check('dedicated stock endpoint updates stock', result.status === 200 && result.data.currentStock === 0)
  result = await api('GET', '/api/admin/ingredients/out-of-stock', { cookie: adminCookie })
  check('out-of-stock list includes ingredients below one-pizza usage',
    result.status === 200 && result.data.some((item) => item.id === ingredientFixtures.vegetable.id))
  await Ingredient.updateOne({ _id: ingredientFixtures.vegetable.id }, { $set: { currentStock: 40 } })

  console.log('\nCOD ingredient deduction, insufficient stock and cancellation')
  const firstIngredientOrder = await api('POST', '/api/orders', { body: customOrderPayload() })
  if (firstIngredientOrder.data?.id) createdOrderIds.push(firstIngredientOrder.data.id)
  const postOrderStocks = await Promise.all(Object.values(ingredientFixtures).slice(0, 4).map(({ id }) => Ingredient.findById(id).select('currentStock')))
  check('COD custom order deducts each configured ingredient quantity',
    firstIngredientOrder.status === 201 && postOrderStocks.map((item) => item.currentStock).join(',') === '9,45,90,36')
  const firstIngredientOrderId = firstIngredientOrder.data?.id
  const cancelResults = await Promise.all([
    api('PATCH', `/api/admin/orders/${firstIngredientOrderId}/cancel`, { cookie: adminCookie }),
    api('PATCH', `/api/admin/orders/${firstIngredientOrderId}/cancel`, { cookie: adminCookie }),
  ])
  const restoredStocks = await Promise.all(Object.values(ingredientFixtures).slice(0, 4).map(({ id }) => Ingredient.findById(id).select('currentStock')))
  check('eligible cancellation restores ingredient stock exactly once',
    cancelResults.filter((item) => item.status === 200).length === 1 &&
      cancelResults.filter((item) => item.status === 409).length === 1 &&
      restoredStocks.map((item) => item.currentStock).join(',') === '10,50,100,40')

  const testIngredients = [ingredientFixtures.base, ingredientFixtures.sauce, ingredientFixtures.cheese, ingredientFixtures.vegetable]
  await Promise.all(testIngredients.map((ingredient) => Ingredient.updateOne(
    { _id: ingredient.id },
    { $set: { currentStock: 0.3, usagePerPizza: 0.1 } }
  )))
  const fractionalOrder = await api('POST', '/api/orders', { body: customOrderPayload(3) })
  if (fractionalOrder.data?.id) createdOrderIds.push(fractionalOrder.data.id)
  const fractionalAfterDeduction = await Promise.all(testIngredients.map(({ id }) => Ingredient.findById(id).select('currentStock')))
  check('three 0.1 portions deduct exactly 0.3 stock',
    fractionalOrder.status === 201 && fractionalAfterDeduction.every((item) => item.currentStock === 0))
  const fractionalCancellation = await api('PATCH', `/api/admin/orders/${fractionalOrder.data?.id}/cancel`, { cookie: adminCookie })
  const fractionalAfterRestore = await Promise.all(testIngredients.map(({ id }) => Ingredient.findById(id).select('currentStock')))
  check('fractional cancellation restores exactly 0.3 stock',
    fractionalCancellation.status === 200 && fractionalAfterRestore.every((item) => item.currentStock === 0.3))
  await Promise.all(testIngredients.map((ingredient) => Ingredient.updateOne(
    { _id: ingredient.id },
    { $set: { currentStock: ingredient.currentStock, usagePerPizza: ingredient.usagePerPizza } }
  )))

  const staleOptionBody = customOrderPayload()
  staleOptionBody.items.push({ id: slug, qty: 1 })
  const staleOptionQuote = await quoteOrder({ body: staleOptionBody })
  const stockBeforeStaleOption = await Product.findById(product._id).select('stockQuantity')
  const ingredientStockBeforeStaleOption = await Promise.all(testIngredients.map(({ id }) => Ingredient.findById(id).select('currentStock')))
  await BuilderOption.updateOne({ optionId: ingredientFixtures.baseOptionId }, { $set: { isActive: false } })
  const staleOptionRejected = await createOrderFromQuote({ quote: staleOptionQuote })
    .then(() => false, (error) => error.statusCode === 409)
  const stockAfterStaleOption = await Product.findById(product._id).select('stockQuantity')
  const ingredientStockAfterStaleOption = await Promise.all(testIngredients.map(({ id }) => Ingredient.findById(id).select('currentStock')))
  check('builder option deactivated after quote aborts product and ingredient deductions',
    staleOptionRejected && stockAfterStaleOption.stockQuantity === stockBeforeStaleOption.stockQuantity &&
      ingredientStockAfterStaleOption.every((item, index) => item.currentStock === ingredientStockBeforeStaleOption[index].currentStock))
  await BuilderOption.updateOne({ optionId: ingredientFixtures.baseOptionId }, { $set: { isActive: true } })

  await Ingredient.updateOne({ _id: ingredientFixtures.sauce.id }, { $set: { currentStock: 4 } })
  result = await api('POST', '/api/orders', { body: customOrderPayload() })
  check('order with insufficient ingredient stock is rejected without deduction',
    result.status === 400 && (await Ingredient.findById(ingredientFixtures.sauce.id)).currentStock === 4)

  await Ingredient.updateOne({ _id: ingredientFixtures.sauce.id }, { $set: { currentStock: 5 } })
  const concurrentIngredients = await Promise.all([
    api('POST', '/api/orders', { body: customOrderPayload() }),
    api('POST', '/api/orders', { body: customOrderPayload() }),
  ])
  concurrentIngredients.forEach((item) => item.data?.id && createdOrderIds.push(item.data.id))
  check('concurrent COD orders cannot oversell the last sauce portion',
    concurrentIngredients.filter((item) => item.status === 201).length === 1 &&
      concurrentIngredients.some((item) => [400, 409].includes(item.status)) &&
      (await Ingredient.findById(ingredientFixtures.sauce.id)).currentStock === 0)

  result = await api('DELETE', `/api/admin/ingredients/${ingredientFixtures.base.id}`, { cookie: adminCookie })
  check('ingredient with custom order history is soft-deactivated',
    result.status === 200 && result.data.softDeleted === true && result.data.ingredient.isActive === false)

  console.log('Inventory permissions and admin APIs')
  result = await api('GET', '/api/admin/inventory')
  check('inventory requires authentication (401)', result.status === 401)
  result = await api('GET', '/api/admin/inventory', { cookie: customerCookie })
  check('inventory is admin-only (403)', result.status === 403)
  result = await api('PATCH', `/api/admin/inventory/${slug}`, {
    cookie: customerCookie,
    body: { stockQuantity: 10 },
  })
  check('customer cannot modify stock (403)', result.status === 403)
  result = await api('GET', '/api/admin/inventory', { cookie: adminCookie })
  check('admin can view inventory', result.status === 200 && result.data.some((item) => item.slug === slug))
  result = await api('GET', '/api/products')
  const publicProduct = result.data.find((item) => item.id === slug)
  check('public product response does not expose inventory fields',
    publicProduct && !('stockQuantity' in publicProduct) && !('lowStockThreshold' in publicProduct))

  console.log('\nAtomic stock deduction and overselling')
  result = await api('POST', '/api/orders', { body: orderPayload(2) })
  const firstOrderId = result.data?.id
  if (firstOrderId) createdOrderIds.push(firstOrderId)
  check('successful order deducts stock (3 to 1)',
    result.status === 201 && (await Product.findById(product._id)).stockQuantity === 1)

  result = await api('POST', '/api/orders', { body: orderPayload(2) })
  check('insufficient stock is rejected (409) without negative stock',
    result.status === 409 && (await Product.findById(product._id)).stockQuantity === 1)

  const concurrent = await Promise.all([
    api('POST', '/api/orders', { body: orderPayload(1) }),
    api('POST', '/api/orders', { body: orderPayload(1) }),
  ])
  for (const response of concurrent) {
    if (response.data?.id) createdOrderIds.push(response.data.id)
  }
  check('concurrent orders cannot oversell the last unit',
    concurrent.filter((response) => response.status === 201).length === 1 &&
      concurrent.filter((response) => response.status === 409).length === 1 &&
      (await Product.findById(product._id)).stockQuantity === 0)

  console.log('\nCancellation and duplicate prevention')
  result = await api('PATCH', `/api/admin/orders/${firstOrderId}/cancel`, { cookie: customerCookie })
  check('customer cannot cancel as admin (403)', result.status === 403)
  const cancellations = await Promise.all([
    api('PATCH', `/api/admin/orders/${firstOrderId}/cancel`, { cookie: adminCookie }),
    api('PATCH', `/api/admin/orders/${firstOrderId}/cancel`, { cookie: adminCookie }),
  ])
  result = cancellations.find((response) => response.status === 200)
  const canceledOrder = await Order.findOne({ orderId: firstOrderId })
  check('admin cancellation restores stock (0 to 2)',
    result.status === 200 && result.data.status === 'Cancelled' &&
      canceledOrder.inventoryStatus === 'restored' &&
      (await Product.findById(product._id)).stockQuantity === 2)

  check('concurrent duplicate cancellation restores stock once',
    cancellations.filter((response) => response.status === 200).length === 1 &&
      cancellations.filter((response) => response.status === 409).length === 1 &&
      (await Product.findById(product._id)).stockQuantity === 2)

  const concurrentWinner = concurrent.find((response) => response.status === 201)?.data?.id
  result = await api('PATCH', `/api/admin/orders/${concurrentWinner}/status`, {
    cookie: adminCookie,
    body: { status: 'In Kitchen' },
  })
  check('advancing status does not deduct stock a second time',
    result.status === 200 && (await Product.findById(product._id)).stockQuantity === 2)
  result = await api('PATCH', `/api/admin/orders/${concurrentWinner}/cancel`, { cookie: adminCookie })
  check('cancellation after kitchen entry is rejected without restore',
    result.status === 409 && (await Product.findById(product._id)).stockQuantity === 2)

  console.log('\nLow-stock and out-of-stock reports')
  result = await api('GET', '/api/admin/inventory/low-stock', { cookie: adminCookie })
  check('low-stock report includes quantity at threshold',
    result.status === 200 && result.data.some((item) => item.slug === slug && item.stockQuantity === 2))
  result = await api('GET', '/api/admin/inventory/out-of-stock', { cookie: adminCookie })
  check('out-of-stock report excludes positive stock',
    result.status === 200 && !result.data.some((item) => item.slug === slug))
  result = await api('PATCH', `/api/admin/inventory/${slug}`, {
    cookie: adminCookie,
    body: { stockQuantity: 0, lowStockThreshold: 1 },
  })
  check('admin can update stock and threshold',
    result.status === 200 && result.data.stockQuantity === 0 && result.data.lowStockThreshold === 1)
  result = await api('GET', '/api/admin/inventory/out-of-stock', { cookie: adminCookie })
  check('out-of-stock report includes zero quantity',
    result.status === 200 && result.data.some((item) => item.slug === slug))
  result = await api('PATCH', `/api/admin/inventory/${slug}`, {
    cookie: adminCookie,
    body: { stockQuantity: -1 },
  })
  check('negative inventory values are rejected (400)', result.status === 400)
}

async function cleanup() {
  await Order.deleteMany({ orderId: { $in: createdOrderIds } })
  await BuilderOption.deleteMany({ _id: { $in: createdBuilderOptionIds } })
  await Ingredient.deleteMany({ _id: { $in: createdIngredientIds } })
  await User.deleteMany({ email: { $in: [adminEmail, customerEmail] } })
  await Product.deleteOne({ slug })
}

run()
  .catch((error) => {
    failed++
    console.error(`\nInventory smoke test crashed: ${error.message}`)
  })
  .finally(async () => {
    try {
      await cleanup()
    } catch (error) {
      failed++
      console.error('Cleanup failed:', error.message)
    }
    if (mongoose.connection.readyState) await disconnectDB()
    console.log(`\n${passed} passed, ${failed} failed`)
    process.exit(failed ? 1 : 0)
  })
