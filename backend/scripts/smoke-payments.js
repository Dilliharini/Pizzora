// Isolated payment lifecycle test using a fake Razorpay transport and temporary MongoDB records.
import '../config/env.js'
import { createHmac } from 'node:crypto'
import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import Category from '../models/Category.js'
import BuilderOption from '../models/BuilderOption.js'
import Ingredient from '../models/Ingredient.js'
import Order from '../models/Order.js'
import PaymentAttempt from '../models/PaymentAttempt.js'
import Product from '../models/Product.js'
import { createPaymentService } from '../services/paymentService.js'

const stamp = Date.now()
const slug = `payment-smoke-${stamp}`
const keySecret = 'payment-smoke-only-secret'
const createdOrderIds = []
const createdPaymentOrderIds = []
const createdIngredientIds = []
const createdBuilderOptionIds = []
const payments = new Map()
let providerSequence = 0
let passed = 0
let failed = 0
let product
let ingredientFixture = {}

const check = (label, condition) => {
  if (condition) {
    passed++
    console.log(`  PASS  ${label}`)
  } else {
    failed++
    console.log(`  FAIL  ${label}`)
  }
}

const fakeClient = {
  isConfigured: () => true,
  getKeyId: () => 'rzp_test_smoke',
  async createOrder({ amount, currency }) {
    const id = `order_smoke_${++providerSequence}`
    return { id, amount, currency }
  },
  async getPayment(id) {
    return payments.get(id)
  },
  async getOrderPayments(orderId) {
    return { items: [...payments.values()].filter((payment) => payment.order_id === orderId) }
  },
  async capturePayment(id) {
    const payment = { ...payments.get(id), status: 'captured' }
    payments.set(id, payment)
    return payment
  },
  async refundPayment(id, amount) {
    const previous = payments.get(id)
    const amountRefunded = (previous.amount_refunded || 0) + amount
    const payment = { ...previous, amount_refunded: amountRefunded, status: 'refunded' }
    payments.set(id, payment)
    return payment
  },
}

const service = createPaymentService({
  client: fakeClient,
  keyId: 'rzp_test_smoke',
  keySecret,
  configured: () => true,
})

const checkout = () => ({
  customer: 'Payment Smoke',
  phone: '9876543210',
  address: '12 Test Street, Chennai - 600001',
  items: [{ id: slug, qty: 1 }],
})

const customCheckout = () => ({
  customer: 'Payment Smoke Custom',
  phone: '9876543210',
  address: '12 Test Street, Chennai - 600001',
  items: [{
    qty: 1,
    custom: {
      ids: {
        base: ingredientFixture.baseOptionId,
        sauce: ingredientFixture.sauceOptionId,
        cheese: ingredientFixture.cheeseOptionId,
        toppings: [ingredientFixture.vegetableOptionId],
      },
    },
  }],
})

async function createIngredientFixture() {
  const definitions = [
    { key: 'base', type: 'base', name: `Payment Smoke Base ${stamp}`, category: 'Pizza Base', unit: 'pieces', currentStock: 10, lowStockThreshold: 2, usagePerPizza: 1 },
    { key: 'sauce', type: 'sauce', name: `Payment Smoke Sauce ${stamp}`, category: 'Sauce', unit: 'millilitres', currentStock: 50, lowStockThreshold: 10, usagePerPizza: 5 },
    { key: 'cheese', type: 'cheese', name: `Payment Smoke Cheese ${stamp}`, category: 'Cheese', unit: 'grams', currentStock: 100, lowStockThreshold: 20, usagePerPizza: 10 },
    { key: 'vegetable', type: 'topping', name: `Payment Smoke Vegetable ${stamp}`, category: 'Vegetables', unit: 'grams', currentStock: 40, lowStockThreshold: 5, usagePerPizza: 4 },
  ]
  const options = {}
  for (const definition of definitions) {
    const ingredient = await Ingredient.create(definition)
    createdIngredientIds.push(ingredient._id)
    const optionId = `payment-${definition.key}-${stamp}`
    const option = await BuilderOption.create({
      type: definition.type,
      optionId,
      name: definition.name,
      price: 0,
      ingredient: ingredient._id,
    })
    createdBuilderOptionIds.push(option._id)
    options[definition.key] = optionId
    ingredientFixture[definition.key] = ingredient
  }
  ingredientFixture.baseOptionId = options.base
  ingredientFixture.sauceOptionId = options.sauce
  ingredientFixture.cheeseOptionId = options.cheese
  ingredientFixture.vegetableOptionId = options.vegetable
}

async function readIngredientStocks() {
  return Promise.all(['base', 'sauce', 'cheese', 'vegetable'].map(async (key) =>
    (await Ingredient.findById(ingredientFixture[key]._id).select('currentStock')).currentStock
  ))
}

const signedPayload = (orderId, paymentId) => ({
  razorpay_order_id: orderId,
  razorpay_payment_id: paymentId,
  razorpay_signature: createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex'),
})

async function run() {
  await connectDB()
  await Order.init()
  await PaymentAttempt.init()
  const category = await Category.findOne()
  if (!category) throw new Error('Seed a category before running payment smoke tests.')
  product = await Product.create({
    slug,
    name: 'Payment Smoke Pizza',
    description: 'Temporary payment test fixture',
    price: 100,
    veg: true,
    category: category._id,
    stockQuantity: 5,
    lowStockThreshold: 1,
  })
  await createIngredientFixture()

  console.log('Razorpay payment lifecycle')
  const paymentOrder = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `success-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(paymentOrder.id)
  const expectedPaise = 100 * 100 + 49 * 100 + 5 * 100
  check('provider order uses server-calculated INR amount', paymentOrder.amount === expectedPaise && paymentOrder.currency === 'INR')
  check('provider key exposed to checkout is the test key id only', paymentOrder.keyId === 'rzp_test_smoke')

  const providerPaymentId = `pay_smoke_${stamp}`
  payments.set(providerPaymentId, {
    id: providerPaymentId,
    order_id: paymentOrder.id,
    amount: paymentOrder.amount,
    currency: 'INR',
    status: 'captured',
  })
  const verificationPayload = signedPayload(paymentOrder.id, providerPaymentId)
  const verification = await service.verifyPayment(verificationPayload)
  if (verification.order?.orderId) createdOrderIds.push(verification.order.orderId)
  check('valid captured payment creates a Paid order', verification.verified && verification.order?.paymentStatus === 'Paid')
  check('successful payment deducts inventory once', (await Product.findById(product._id)).stockQuantity === 4)

  const duplicate = await service.verifyPayment(verificationPayload)
  check('duplicate verification returns the same order', duplicate.idempotent && duplicate.order.id === verification.order.id)
  check('duplicate verification does not deduct stock again', (await Product.findById(product._id)).stockQuantity === 4)

  const customPaymentOrder = await service.createPaymentOrder({
    body: customCheckout(),
    idempotencyKey: `custom-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(customPaymentOrder.id)
  const customPaymentId = `pay_custom_${stamp}`
  payments.set(customPaymentId, {
    id: customPaymentId,
    order_id: customPaymentOrder.id,
    amount: customPaymentOrder.amount,
    currency: 'INR',
    status: 'captured',
  })
  const customVerificationPayload = signedPayload(customPaymentOrder.id, customPaymentId)
  const customVerification = await service.verifyPayment(customVerificationPayload)
  if (customVerification.order?.orderId) createdOrderIds.push(customVerification.order.orderId)
  check('successful Razorpay payment deducts configured ingredient amounts',
    customVerification.verified && (await readIngredientStocks()).join(',') === '9,45,90,36')
  const customDuplicate = await service.verifyPayment(customVerificationPayload)
  check('duplicate Razorpay verification does not deduct ingredients twice',
    customDuplicate.idempotent && (await readIngredientStocks()).join(',') === '9,45,90,36')
  const capturedFailureCallback = await service.markPaymentFailed(customPaymentOrder.id, customPaymentOrder.cancellationToken)
    .then(() => false, (error) => error.statusCode === 409)
  check('captured payment cannot be marked failed by the checkout callback',
    capturedFailureCallback && (await readIngredientStocks()).join(',') === '9,45,90,36')

  const concurrentPaymentOrder = await service.createPaymentOrder({
    body: customCheckout(),
    idempotencyKey: `concurrent-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(concurrentPaymentOrder.id)
  const concurrentPaymentId = `pay_concurrent_${stamp}`
  payments.set(concurrentPaymentId, {
    id: concurrentPaymentId,
    order_id: concurrentPaymentOrder.id,
    amount: concurrentPaymentOrder.amount,
    currency: 'INR',
    status: 'captured',
    amount_refunded: 0,
  })
  const concurrentPayload = signedPayload(concurrentPaymentOrder.id, concurrentPaymentId)
  const concurrentVerifications = await Promise.all([
    service.verifyPayment(concurrentPayload).then((value) => value, (error) => error),
    service.verifyPayment(concurrentPayload).then((value) => value, (error) => error),
  ])
  concurrentVerifications.forEach((result) => result.order?.orderId && createdOrderIds.push(result.order.orderId))
  check('concurrent verification creates at most one order and deducts ingredients once',
    concurrentVerifications.some((result) => result.verified) &&
      await Order.countDocuments({ razorpayOrderId: concurrentPaymentOrder.id }) === 1 &&
      (await readIngredientStocks()).join(',') === '8,40,80,32')

  const missingDetails = await service.verifyPayment({})
    .then(() => false, () => true)
  check('missing payment details are rejected', missingDetails)

  const badSignature = await service.verifyPayment({
    ...verificationPayload,
    razorpay_signature: '0'.repeat(64),
  }).then(() => false, () => true)
  check('invalid signature is rejected', badSignature)

  const mismatchOrder = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `mismatch-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(mismatchOrder.id)
  const mismatchPaymentId = `pay_mismatch_${stamp}`
  payments.set(mismatchPaymentId, {
    id: mismatchPaymentId,
    order_id: mismatchOrder.id,
    amount: mismatchOrder.amount + 100,
    currency: 'INR',
    status: 'captured',
  })
  const mismatchedPayment = await service.verifyPayment(signedPayload(mismatchOrder.id, mismatchPaymentId))
    .then(() => false, () => true)
  check('signed payment with mismatched provider amount is rejected',
    mismatchedPayment && !(await Order.exists({ razorpayOrderId: mismatchOrder.id })))
  check('captured amount mismatch is refunded',
    payments.get(mismatchPaymentId)?.status === 'refunded' &&
      payments.get(mismatchPaymentId)?.amount_refunded === mismatchOrder.amount + 100)
  check('mismatched payment does not deduct inventory', (await Product.findById(product._id)).stockQuantity === 4)

  const failedOrder = await service.createPaymentOrder({
    body: customCheckout(),
    idempotencyKey: `failed-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(failedOrder.id)
  const failedPaymentId = `pay_failed_${stamp}`
  payments.set(failedPaymentId, {
    id: failedPaymentId,
    order_id: failedOrder.id,
    amount: failedOrder.amount,
    currency: 'INR',
    status: 'failed',
  })
  const failedPayment = await service.verifyPayment(signedPayload(failedOrder.id, failedPaymentId))
    .then(() => false, () => true)
  check('failed provider payment is rejected without creating an order', failedPayment &&
    !(await Order.exists({ razorpayOrderId: failedOrder.id })))
  check('failed payment does not deduct inventory', (await Product.findById(product._id)).stockQuantity === 4)
  check('failed Razorpay payment does not deduct ingredients', (await readIngredientStocks()).join(',') === '9,45,90,36')

  const cancelledOrder = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `cancel-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(cancelledOrder.id)
  const unauthenticatedCancel = await service.markPaymentFailed(cancelledOrder.id, '0'.repeat(64))
    .then(() => false, () => true)
  check('payment cancellation requires the attempt cancellation token', unauthenticatedCancel)
  const cancelledPaymentId = `pay_cancelled_${stamp}`
  payments.set(cancelledPaymentId, {
    id: cancelledPaymentId,
    order_id: cancelledOrder.id,
    amount: cancelledOrder.amount,
    currency: 'INR',
    status: 'failed',
    amount_refunded: 0,
  })
  await service.markPaymentFailed(cancelledOrder.id, cancelledOrder.cancellationToken)
  const cancelledPayment = await service.verifyPayment(signedPayload(cancelledOrder.id, `pay_cancel_${stamp}`))
    .then(() => false, () => true)
  check('cancelled checkout cannot be verified into an order', cancelledPayment &&
    !(await Order.exists({ razorpayOrderId: cancelledOrder.id })))
  check('cancelled payment does not deduct inventory', (await Product.findById(product._id)).stockQuantity === 4)

  const insufficientOrder = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `stockfail-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(insufficientOrder.id)
  const insufficientPaymentId = `pay_stockfail_${stamp}`
  payments.set(insufficientPaymentId, {
    id: insufficientPaymentId,
    order_id: insufficientOrder.id,
    amount: insufficientOrder.amount,
    currency: 'INR',
    status: 'captured',
  })
  await Product.updateOne({ _id: product._id }, { $set: { stockQuantity: 0 } })
  const insufficientStock = await service.verifyPayment(signedPayload(insufficientOrder.id, insufficientPaymentId))
    .then(() => false, () => true)
  check('insufficient stock prevents an order and initiates refund',
    insufficientStock && payments.get(insufficientPaymentId)?.status === 'refunded' &&
      !(await Order.exists({ razorpayOrderId: insufficientOrder.id })))
  check('insufficient-stock payment does not create negative inventory',
    (await Product.findById(product._id)).stockQuantity === 0)
  await Product.updateOne({ _id: product._id }, { $set: { stockQuantity: 5 } })

  const rollbackOrder = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `rollback-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(rollbackOrder.id)
  const rollbackPaymentId = `pay_rollback_${stamp}`
  payments.set(rollbackPaymentId, {
    id: rollbackPaymentId,
    order_id: rollbackOrder.id,
    amount: rollbackOrder.amount,
    currency: 'INR',
    status: 'captured',
  })
  const conflictingOrderId = `PZR-SMOKE-ROLLBACK-${stamp}`
  await Order.create({
    orderId: conflictingOrderId,
    customer: 'Rollback Fixture',
    phone: '9876543210',
    address: '12 Test Street, Chennai - 600001',
    items: [{ product: slug, name: 'Payment Smoke Pizza', qty: 1, price: 100 }],
    subtotal: 100,
    deliveryFee: 49,
    tax: 5,
    amount: 154,
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'Pending',
    razorpayOrderId: rollbackOrder.id,
  })
  createdOrderIds.push(conflictingOrderId)
  const rolledBack = await service.verifyPayment(signedPayload(rollbackOrder.id, rollbackPaymentId))
    .then(() => false, () => true)
  check('failed order transaction is rolled back and captured payment refunded',
    rolledBack && payments.get(rollbackPaymentId)?.status === 'refunded')
  check('transaction rollback restores attempted inventory changes',
    (await Product.findById(product._id)).stockQuantity === 5)
  await Order.deleteOne({ orderId: conflictingOrderId })

  const retryOrder = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `idempotent-${stamp}-payment-key`,
  })
  createdPaymentOrderIds.push(retryOrder.id)
  const retrySame = await service.createPaymentOrder({
    body: checkout(),
    idempotencyKey: `idempotent-${stamp}-payment-key`,
  })
  check('same idempotency key reuses one provider order and cancellation token',
    retrySame.id === retryOrder.id && retrySame.cancellationToken === retryOrder.cancellationToken)
}

async function cleanup() {
  await Order.deleteMany({ orderId: { $in: createdOrderIds } })
  await PaymentAttempt.deleteMany({ razorpayOrderId: { $in: createdPaymentOrderIds } })
  await PaymentAttempt.deleteMany({ idempotencyKey: { $regex: `-${stamp}-payment-key$` } })
  await BuilderOption.deleteMany({ _id: { $in: createdBuilderOptionIds } })
  await Ingredient.deleteMany({ _id: { $in: createdIngredientIds } })
  await Product.deleteOne({ slug })
}

run()
  .catch((error) => {
    failed++
    console.error(`\nPayment smoke test crashed: ${error.message}`)
  })
  .finally(async () => {
    try {
      await cleanup()
    } catch (error) {
      failed++
      console.error(`Payment smoke cleanup failed: ${error.message}`)
    }
    if (mongoose.connection.readyState) await disconnectDB()
    console.log(`\n${passed} passed, ${failed} failed`)
    process.exit(failed ? 1 : 0)
  })
