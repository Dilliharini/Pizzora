import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import { createPaymentService } from '../services/paymentService.js'

const keySecret = 'payment-state-unit-test-secret'
const paymentOrderId = 'order_state_test'
const paymentId = 'pay_state_test'
const cancellationToken = 'a'.repeat(64)
const amountPaise = 1000

function matches(record, query) {
  return Object.entries(query).every(([key, expected]) => {
    const actual = record[key]
    if (expected && typeof expected === 'object' && '$in' in expected) return expected.$in.includes(actual)
    if (expected instanceof Date) return actual instanceof Date && actual.getTime() === expected.getTime()
    return actual === expected
  })
}

function createHarness({ paymentStatus = 'captured', blockGetPayment = false } = {}) {
  const attempt = {
    _id: 'attempt-state-test',
    idempotencyKey: 'state-test-idempotency-key',
    razorpayOrderId: paymentOrderId,
    cancellationTokenHash: createHash('sha256').update(cancellationToken).digest('hex'),
    quote: { customer: 'State Test', lines: [], totals: { subtotal: 1000, delivery: 0, tax: 0, total: 1000 } },
    amountPaise,
    status: 'pending',
    expiresAt: new Date(Date.now() + 60_000),
    orderId: null,
    razorpayPaymentId: null,
    verificationPaymentId: null,
    verificationToken: null,
    verificationStartedAt: null,
  }
  const orders = []
  let stockDeductions = 0
  let sequence = 0
  let releasePaymentRead
  let paymentReadStarted
  const paymentReadStartedPromise = new Promise((resolve) => { paymentReadStarted = resolve })
  const payment = {
    id: paymentId,
    order_id: paymentOrderId,
    amount: amountPaise,
    currency: 'INR',
    status: paymentStatus,
    amount_refunded: 0,
  }

  const attemptModel = {
    async findOne(query) {
      return matches(attempt, query) ? { ...attempt } : null
    },
    async findOneAndUpdate(query, update) {
      if (!matches(attempt, query)) return null
      Object.assign(attempt, update.$set)
      return { ...attempt }
    },
    async updateOne(query, update) {
      if (!matches(attempt, query)) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 }
      Object.assign(attempt, update.$set)
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 }
    },
  }
  const orderModel = {
    async findOne(query) {
      return orders.find((order) => matches(order, query)) ?? null
    },
  }
  const client = {
    isConfigured: () => true,
    getKeyId: () => 'rzp_test_state',
    async getPayment() {
      if (blockGetPayment) {
        paymentReadStarted()
        await new Promise((resolve) => { releasePaymentRead = resolve })
      }
      return { ...payment }
    },
    async getOrderPayments(orderId) {
      return { items: payment.order_id === orderId ? [{ ...payment }] : [] }
    },
    async capturePayment() {
      payment.status = 'captured'
      return { ...payment }
    },
    async refundPayment(_id, amount) {
      payment.amount_refunded += amount
      payment.status = payment.amount_refunded >= amountPaise ? 'refunded' : 'captured'
      return { ...payment }
    },
  }
  const service = createPaymentService({
    client,
    keyId: 'rzp_test_state',
    keySecret,
    configured: () => true,
    attemptModel,
    orderModel,
    quoteOrderFn: async () => attempt.quote,
    createOrderFromQuoteFn: async ({ razorpayOrderId, razorpayPaymentId, paymentAttemptId, verificationToken }) => {
      if (orders.some((order) => order.razorpayOrderId === razorpayOrderId)) {
        const duplicate = new Error('duplicate')
        duplicate.code = 11000
        throw duplicate
      }
      if (attempt._id !== paymentAttemptId || attempt.status !== 'verifying' || attempt.verificationToken !== verificationToken) {
        throw new Error('verification fence did not match')
      }
      const order = {
        orderId: `PZR-STATE-${++sequence}`,
        razorpayOrderId,
        razorpayPaymentId,
        paymentStatus: 'Paid',
      }
      orders.push(order)
      stockDeductions++
      Object.assign(attempt, {
        status: 'paid',
        orderId: order.orderId,
        razorpayPaymentId,
        verificationToken: null,
        verificationStartedAt: null,
      })
      return order
    },
  })

  const signature = createHmac('sha256', keySecret)
    .update(`${paymentOrderId}|${paymentId}`)
    .digest('hex')

  return {
    attempt,
    orders,
    payment,
    service,
    signature,
    paymentReadStartedPromise,
    releasePaymentRead: () => releasePaymentRead?.(),
    get stockDeductions() { return stockDeductions },
  }
}

test('duplicate verification requests create one order and deduct once', async () => {
  const harness = createHarness()
  const payload = {
    razorpay_order_id: paymentOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: harness.signature,
  }
  const results = await Promise.allSettled([
    harness.service.verifyPayment(payload),
    harness.service.verifyPayment(payload),
  ])

  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  assert.equal(harness.orders.length, 1)
  assert.equal(harness.stockDeductions, 1)
  const retry = await harness.service.verifyPayment(payload)
  assert.equal(retry.idempotent, true)
  assert.equal(harness.stockDeductions, 1)
})

test('failure callback racing with verification cannot mark a captured payment failed', async () => {
  const harness = createHarness({ blockGetPayment: true })
  const payload = {
    razorpay_order_id: paymentOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: harness.signature,
  }
  const verification = harness.service.verifyPayment(payload)
  await harness.paymentReadStartedPromise
  const failure = await harness.service.markPaymentFailed(paymentOrderId, cancellationToken)
  harness.releasePaymentRead()
  const verified = await verification

  assert.equal(failure.cancelled, false)
  assert.equal(verified.verified, true)
  assert.equal(harness.attempt.status, 'paid')
  assert.equal(harness.orders.length, 1)
  assert.equal(harness.stockDeductions, 1)
})

test('captured provider payment is resolved instead of silently marked failed', async () => {
  const harness = createHarness()
  const result = await harness.service.markPaymentFailed(paymentOrderId, cancellationToken)

  assert.equal(result.cancelled, false)
  assert.equal(result.verified, true)
  assert.equal(harness.attempt.status, 'paid')
  assert.equal(harness.orders.length, 1)
  assert.equal(harness.stockDeductions, 1)
})

test('frontend failure callback cannot fail an attempt with no authoritative failed payment', async () => {
  const harness = createHarness({ paymentStatus: 'created' })
  const result = await harness.service.markPaymentFailed(paymentOrderId, cancellationToken)
  assert.equal(result.cancelled, false)
  assert.equal(result.pending, true)
  assert.equal(harness.attempt.status, 'pending')
  assert.equal(harness.stockDeductions, 0)
})

test('captured retry is recovered even if an earlier payment attempt was marked failed', async () => {
  const harness = createHarness()
  harness.attempt.status = 'failed'
  const result = await harness.service.markPaymentFailed(paymentOrderId, cancellationToken)

  assert.equal(result.cancelled, false)
  assert.equal(result.verified, true)
  assert.equal(harness.attempt.status, 'paid')
  assert.equal(harness.orders.length, 1)
  assert.equal(harness.stockDeductions, 1)
})

test('provider-confirmed failure leaves the attempt and inventory failed/unmodified', async () => {
  const harness = createHarness({ paymentStatus: 'failed' })
  const result = await harness.service.verifyPayment({
    razorpay_order_id: paymentOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: harness.signature,
  }).then(() => null, (error) => error)

  assert.equal(result?.statusCode, 409)
  assert.equal(harness.attempt.status, 'failed')
  assert.equal(harness.orders.length, 0)
  assert.equal(harness.stockDeductions, 0)
})

test('captured payment with mismatched amount follows refund recovery', async () => {
  const harness = createHarness()
  harness.payment.amount = amountPaise + 250
  const result = await harness.service.verifyPayment({
    razorpay_order_id: paymentOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: harness.signature,
  }).then(() => null, (error) => error)

  assert.equal(result?.statusCode, 409)
  assert.equal(harness.attempt.status, 'refunded')
  assert.equal(harness.payment.status, 'refunded')
  assert.equal(harness.payment.amount_refunded, amountPaise + 250)
  assert.equal(harness.orders.length, 0)
  assert.equal(harness.stockDeductions, 0)
})