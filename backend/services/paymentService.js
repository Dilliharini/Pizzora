import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import ApiError from '../utils/ApiError.js'
import Order from '../models/Order.js'
import PaymentAttempt from '../models/PaymentAttempt.js'
import { createOrderFromQuote, quoteOrder } from './orderService.js'
import { razorpayClient } from './razorpayClient.js'

const ATTEMPT_TTL_MS = 15 * 60 * 1000
const VERIFY_LEASE_MS = 60 * 1000
const PAISA_PER_RUPEE = 100

export function verifyRazorpaySignature({ orderId, paymentId, signature, keySecret }) {
  if (
    typeof orderId !== 'string' ||
    typeof paymentId !== 'string' ||
    typeof signature !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) return false

  const expected = createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest()
  const received = Buffer.from(signature, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

function providerOrderResponse(attempt, keyId, cancellationToken) {
  return {
    id: attempt.razorpayOrderId,
    amount: attempt.amountPaise,
    currency: 'INR',
    keyId,
    cancellationToken,
  }
}

const hashToken = (token) => createHash('sha256').update(token).digest()

export function createPaymentService({
  client = razorpayClient,
  keyId = () => client.getKeyId(),
  keySecret = () => process.env.RAZORPAY_KEY_SECRET?.trim() || '',
  configured = () => client.isConfigured(),
  attemptModel = PaymentAttempt,
  orderModel = Order,
  quoteOrderFn = quoteOrder,
  createOrderFromQuoteFn = createOrderFromQuote,
} = {}) {
  const getKey = () => typeof keyId === 'function' ? keyId() : keyId
  const getSecret = () => typeof keySecret === 'function' ? keySecret() : keySecret
  const assertConfigured = () => {
    if (!configured()) throw new ApiError(503, 'Razorpay Test Mode is not configured on the server')
  }

  async function createPaymentOrder({ body = {}, user = null, idempotencyKey }) {
    assertConfigured()
    if (typeof idempotencyKey !== 'string' || !/^[a-z0-9-]{16,64}$/i.test(idempotencyKey)) {
      throw ApiError.badRequest('A valid Idempotency-Key header is required')
    }

    const quote = await quoteOrderFn({ body, user, paymentMethod: 'razorpay' })
    const cancellationToken = createHmac('sha256', getSecret())
      .update(`payment-cancellation:${idempotencyKey}`)
      .digest('hex')
    const amountPaise = Math.round(quote.totals.total * PAISA_PER_RUPEE)
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 1) {
      throw ApiError.badRequest('Payment amount must be greater than zero')
    }

    const existing = await attemptModel.findOne({ idempotencyKey })
    if (existing) {
      if (JSON.stringify(existing.quote) !== JSON.stringify(quote)) {
        throw ApiError.conflict('This idempotency key was already used for a different checkout')
      }
      if (existing.status === 'pending' && existing.expiresAt > new Date()) {
        return providerOrderResponse(existing, getKey(), cancellationToken)
      }
      throw ApiError.conflict('This payment attempt is no longer available. Start checkout again.')
    }

    const attempt = await attemptModel.create({
      idempotencyKey,
      user: user?._id ?? null,
      quote,
      amountPaise,
      cancellationTokenHash: hashToken(cancellationToken).toString('hex'),
      status: 'creating',
      expiresAt: new Date(Date.now() + ATTEMPT_TTL_MS),
    })

    try {
      const providerOrder = await client.createOrder({
        amount: amountPaise,
        currency: 'INR',
        receipt: idempotencyKey.slice(0, 40),
      })
      if (!providerOrder?.id || providerOrder.amount !== amountPaise || providerOrder.currency !== 'INR') {
        throw new ApiError(502, 'Razorpay returned an invalid payment order')
      }
      attempt.razorpayOrderId = providerOrder.id
      attempt.status = 'pending'
      await attempt.save()
      return providerOrderResponse(attempt, getKey(), cancellationToken)
    } catch (error) {
      attempt.status = 'failed'
      await attempt.save()
      throw error
    }
  }

  async function getOrderForPayment(orderId, paymentId) {
    const order = await orderModel.findOne({ razorpayOrderId: orderId })
    if (!order) return null
    if (order.razorpayPaymentId !== paymentId || order.paymentStatus !== 'Paid') {
      throw ApiError.conflict('This Razorpay order is already associated with a different payment')
    }
    return order
  }

  async function reconcilePaidAttempt(attempt, order, paymentId) {
    if (attempt.status !== 'paid' || attempt.orderId !== order.orderId || attempt.razorpayPaymentId !== paymentId) {
      const updated = await attemptModel.updateOne(
        {
          _id: attempt._id,
          status: { $in: ['creating', 'pending', 'verifying', 'refunding', 'failed', 'expired'] },
        },
        { $set: { status: 'paid', razorpayPaymentId: paymentId, orderId: order.orderId } }
      )
      if (updated.matchedCount !== 1) {
        const latest = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
        if (latest?.status !== 'paid' || latest.razorpayPaymentId !== paymentId || latest.orderId !== order.orderId) {
          throw ApiError.conflict('The payment attempt changed while reconciling its order')
        }
      }
    }
    return { verified: true, idempotent: true, order }
  }

  async function claimVerification(attempt, paymentId) {
    const now = new Date()
    const token = randomUUID()
    let filter
    if (attempt.status === 'verifying') {
      if (attempt.verificationPaymentId !== paymentId) {
        throw ApiError.conflict('A different payment is already being verified for this order')
      }
      const leaseExpired = !attempt.verificationStartedAt ||
        now.getTime() - new Date(attempt.verificationStartedAt).getTime() >= VERIFY_LEASE_MS
      if (!leaseExpired) throw ApiError.conflict('Payment verification is already in progress')
      filter = {
        _id: attempt._id,
        status: 'verifying',
        verificationPaymentId: paymentId,
        verificationStartedAt: attempt.verificationStartedAt,
      }
    } else if (['pending', 'expired', 'failed'].includes(attempt.status)) {
      filter = { _id: attempt._id, status: attempt.status }
    } else {
      throw ApiError.conflict('This payment attempt is no longer available')
    }

    const claimed = await attemptModel.findOneAndUpdate(
      filter,
      {
        $set: {
          status: 'verifying',
          verificationPaymentId: paymentId,
          verificationToken: token,
          verificationStartedAt: now,
        },
      },
      { returnDocument: 'after' }
    )
    if (claimed) return { attempt: claimed }

    const latest = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
    if (latest?.status === 'paid' && latest.razorpayPaymentId === paymentId) {
      const order = await getOrderForPayment(attempt.razorpayOrderId, paymentId)
      if (order) return { existingOrder: order }
    }
    throw ApiError.conflict('The payment attempt changed while verification was starting')
  }

  async function setAttemptFailed(attempt, paymentId, token = null) {
    const filter = {
      _id: attempt._id,
      status: token ? 'verifying' : { $in: ['pending', 'expired', 'failed'] },
      ...(token ? { verificationToken: token, verificationPaymentId: paymentId } : {}),
    }
    const updated = await attemptModel.updateOne(filter, {
      $set: {
        status: 'failed',
        verificationPaymentId: paymentId,
        verificationToken: null,
        verificationStartedAt: null,
      },
    })
    if (updated.matchedCount !== 1) {
      const latest = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
      if (latest?.status !== 'failed') throw ApiError.conflict('The payment attempt changed before failure could be recorded')
    }
  }

  async function markAttemptRefunded(attempt, paymentId, token) {
    const updated = await attemptModel.updateOne(
      { _id: attempt._id, status: 'refunding', verificationPaymentId: paymentId, verificationToken: token },
      { $set: { status: 'refunded', razorpayPaymentId: paymentId, verificationStartedAt: null } }
    )
    if (updated.matchedCount !== 1) {
      const latest = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
      if (latest?.status !== 'refunded' || latest.razorpayPaymentId !== paymentId) {
        throw ApiError.conflict('The payment attempt changed before its refund was recorded')
      }
    }
  }

  async function resumeRefund(attempt, paymentId) {
    if (attempt.verificationPaymentId !== paymentId) {
      throw ApiError.conflict('A different payment is being refunded for this order')
    }
    const now = new Date()
    const startedAt = attempt.verificationStartedAt ? new Date(attempt.verificationStartedAt) : null
    if (startedAt && now.getTime() - startedAt.getTime() < VERIFY_LEASE_MS) {
      throw ApiError.conflict('Refund recovery is already in progress')
    }
    const token = randomUUID()
    const claimed = await attemptModel.findOneAndUpdate(
      {
        _id: attempt._id,
        status: 'refunding',
        verificationPaymentId: paymentId,
        verificationStartedAt: attempt.verificationStartedAt,
      },
      { $set: { verificationToken: token, verificationStartedAt: now } },
      { returnDocument: 'after' }
    )
    if (!claimed) throw ApiError.conflict('The refund attempt changed before recovery could start')

    try {
      const latestPayment = await client.getPayment(paymentId)
      const refundAmount = attempt.refundAmountPaise ?? latestPayment.amount
      const alreadyRefunded = latestPayment.status === 'refunded' ||
        (Number.isFinite(latestPayment.amount_refunded) && latestPayment.amount_refunded >= refundAmount)
      if (!alreadyRefunded) {
        const remaining = refundAmount - (latestPayment.amount_refunded || 0)
        if (remaining > 0) await client.refundPayment(paymentId, remaining)
      }
      await markAttemptRefunded(claimed, paymentId, token)
    } catch {
      throw new ApiError(502, 'Captured payment refund recovery is still pending')
    }
    throw ApiError.conflict('The captured payment was refunded because its order could not be completed')
  }

  async function refundCapturedPayment(attempt, payment, token) {
    if (!Number.isSafeInteger(payment.amount) || payment.amount < 1) {
      throw new ApiError(502, 'Captured payment amount is invalid; manual refund recovery is required')
    }
    const refundClaim = await attemptModel.updateOne(
      { _id: attempt._id, status: 'verifying', verificationPaymentId: payment.id, verificationToken: token },
      { $set: { status: 'refunding', refundAmountPaise: payment.amount, verificationStartedAt: new Date() } }
    )
    if (refundClaim.matchedCount !== 1) {
      const latestAttempt = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
      if (latestAttempt?.status === 'refunding') return resumeRefund(latestAttempt, payment.id)
      const existingOrder = await getOrderForPayment(attempt.razorpayOrderId, payment.id)
      if (existingOrder) return reconcilePaidAttempt(attempt, existingOrder, payment.id)
      throw ApiError.conflict('The payment attempt changed before refund recovery started')
    }

    try {
      const latestPayment = await client.getPayment(payment.id)
      if (latestPayment.order_id !== attempt.razorpayOrderId || latestPayment.amount !== payment.amount) {
        throw new Error('Captured payment no longer matches the refund request')
      }
      if (!['captured', 'refunded'].includes(latestPayment.status)) {
        throw new Error('Provider payment is not refundable in its current state')
      }
      const refundAmount = latestPayment.amount
      const alreadyRefunded = latestPayment.status === 'refunded' ||
        (Number.isFinite(latestPayment.amount_refunded) && latestPayment.amount_refunded >= refundAmount)
      if (!alreadyRefunded) {
        const remaining = refundAmount - (latestPayment.amount_refunded || 0)
        if (remaining > 0) await client.refundPayment(payment.id, remaining)
      }
      await markAttemptRefunded(attempt, payment.id, token)
    } catch {
      throw new ApiError(502, 'Payment was captured but the order could not be completed. Refund recovery is pending; contact support if it does not resolve.')
    }
    throw new ApiError(409, 'Payment was captured but the order could not be completed. A refund was initiated.')
  }

  async function createOrderForCapturedPayment(attempt, payment, token) {
    const user = attempt.user ? { _id: attempt.user } : null
    try {
      const order = await createOrderFromQuoteFn({
        quote: attempt.quote,
        user,
        paymentStatus: 'Paid',
        razorpayOrderId: attempt.razorpayOrderId,
        razorpayPaymentId: payment.id,
        paymentAttemptId: attempt._id,
        verificationToken: token,
      })
      const latest = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
      if (latest?.status !== 'paid' || latest.razorpayPaymentId !== payment.id || latest.orderId !== order.orderId) {
        throw ApiError.conflict('The order was created but the payment attempt was not committed with it')
      }
      return { verified: true, idempotent: false, order }
    } catch {
      const duplicateOrder = await getOrderForPayment(attempt.razorpayOrderId, payment.id)
      if (duplicateOrder) return reconcilePaidAttempt(attempt, duplicateOrder, payment.id)
      const latestAttempt = await attemptModel.findOne({ razorpayOrderId: attempt.razorpayOrderId })
      if (
        latestAttempt?.status === 'paid' ||
        latestAttempt?.status === 'refunding' ||
        (latestAttempt?.status === 'verifying' && latestAttempt.verificationToken !== token)
      ) {
        throw ApiError.conflict('Another payment recovery operation owns this attempt')
      }
      return refundCapturedPayment(attempt, payment, token)
    }
  }

  async function completeCapturedPayment(attempt, payment) {
    const claimed = await claimVerification(attempt, payment.id)
    if (claimed.existingOrder) return { verified: true, idempotent: true, order: claimed.existingOrder }
    const tokenizedAttempt = claimed.attempt
    let capturedPayment = payment
    if (capturedPayment.status === 'authorized') {
      capturedPayment = await client.capturePayment(payment.id, {
        amount: attempt.amountPaise,
        currency: 'INR',
      })
    }
    if (capturedPayment?.status === 'failed') {
      await setAttemptFailed(tokenizedAttempt, payment.id, tokenizedAttempt.verificationToken)
      throw ApiError.conflict('Razorpay reported that this payment failed')
    }
    if (capturedPayment?.status !== 'captured') {
      throw ApiError.conflict('Razorpay has not captured this payment')
    }
    return createOrderForCapturedPayment(tokenizedAttempt, capturedPayment, tokenizedAttempt.verificationToken)
  }

  async function verifyPayment(payload = {}) {
    assertConfigured()
    const orderId = payload.razorpay_order_id
    const paymentId = payload.razorpay_payment_id
    const signature = payload.razorpay_signature
    const secret = getSecret()
    if (!verifyRazorpaySignature({ orderId, paymentId, signature, keySecret: secret })) {
      throw ApiError.badRequest('Payment signature verification failed')
    }

    let attempt = await attemptModel.findOne({ razorpayOrderId: orderId })
    if (!attempt) throw ApiError.notFound('Payment attempt not found')
    const existingOrder = await getOrderForPayment(orderId, paymentId)
    if (existingOrder) return reconcilePaidAttempt(attempt, existingOrder, paymentId)
    if (attempt.status === 'refunding') return resumeRefund(attempt, paymentId)
    if (attempt.status === 'paid') {
      if (attempt.razorpayPaymentId !== paymentId) {
        throw ApiError.conflict('This payment order was already verified with a different payment')
      }
      throw ApiError.conflict('The paid order could not be found')
    }

    let payment = await client.getPayment(paymentId)
    if (payment?.order_id !== orderId) {
      throw ApiError.badRequest('Payment details do not match this checkout')
    }
    if (payment.status === 'captured' && (payment.amount !== attempt.amountPaise || payment.currency !== 'INR')) {
      const claimed = await claimVerification(attempt, paymentId)
      if (claimed.existingOrder) return { verified: true, idempotent: true, order: claimed.existingOrder }
      return refundCapturedPayment(claimed.attempt, payment, claimed.attempt.verificationToken)
    }
    if (payment.amount !== attempt.amountPaise || payment.currency !== 'INR') {
      throw ApiError.badRequest('Payment details do not match this checkout')
    }
    if (payment.status === 'failed') {
      await setAttemptFailed(attempt, paymentId)
      throw ApiError.conflict('Razorpay has not captured this payment')
    }
    if (!['authorized', 'captured'].includes(payment.status)) {
      throw ApiError.conflict('Razorpay payment is not in a verifiable state')
    }
    return completeCapturedPayment(attempt, payment)
  }

  async function markPaymentFailed(orderId, cancellationToken) {
    if (typeof orderId !== 'string' || !orderId) throw ApiError.badRequest('razorpay_order_id is required')
    if (typeof cancellationToken !== 'string' || !/^[a-f0-9]{64}$/i.test(cancellationToken)) {
      throw ApiError.badRequest('A valid payment cancellation token is required')
    }
    const attempt = await attemptModel.findOne({ razorpayOrderId: orderId })
    if (!attempt) throw ApiError.notFound('Payment attempt not found')
    const storedHash = Buffer.from(attempt.cancellationTokenHash, 'hex')
    const providedHash = hashToken(cancellationToken)
    if (storedHash.length !== providedHash.length || !timingSafeEqual(storedHash, providedHash)) {
      throw ApiError.forbidden('Payment cancellation token is invalid')
    }
    if (!['pending', 'expired', 'failed'].includes(attempt.status)) {
      return { cancelled: false, status: attempt.status }
    }

    const providerPayments = await client.getOrderPayments(orderId)
    const payments = Array.isArray(providerPayments) ? providerPayments : providerPayments?.items
    if (!Array.isArray(payments) || payments.length === 0) {
      return { cancelled: false, pending: true }
    }
    const captured = payments.find((payment) => payment.order_id === orderId && payment.status === 'captured')
    if (captured) {
      if (captured.amount !== attempt.amountPaise || captured.currency !== 'INR') {
        const claimed = await claimVerification(attempt, captured.id)
        if (claimed.existingOrder) {
          return { cancelled: false, verified: true, idempotent: true, order: claimed.existingOrder }
        }
        await refundCapturedPayment(claimed.attempt, captured, claimed.attempt.verificationToken)
      }
      return {
        cancelled: false,
        ...(await completeCapturedPayment(attempt, captured)),
      }
    }
    const matchingPayments = payments.filter((payment) =>
      payment.order_id === orderId && payment.amount === attempt.amountPaise && payment.currency === 'INR'
    )
    if (matchingPayments.some((payment) => ['authorized', 'created', 'pending'].includes(payment.status))) {
      return { cancelled: false, pending: true }
    }
    if (!matchingPayments.length || matchingPayments.some((payment) => payment.status !== 'failed')) {
      return { cancelled: false, pending: true }
    }
    if (attempt.status === 'failed') return { cancelled: true }

    const updated = await attemptModel.updateOne(
      { _id: attempt._id, status: attempt.status },
      { $set: { status: 'failed' } }
    )
    if (updated.matchedCount !== 1) {
      const latest = await attemptModel.findOne({ razorpayOrderId: orderId })
      if (latest?.status !== 'failed') return { cancelled: false, status: latest?.status ?? 'unknown' }
    }
    return { cancelled: true }
  }

  return { createPaymentOrder, verifyPayment, markPaymentFailed }
}

export const paymentService = createPaymentService()
