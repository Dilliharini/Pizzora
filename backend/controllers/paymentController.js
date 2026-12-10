import { paymentService } from '../services/paymentService.js'
import { razorpayClient } from '../services/razorpayClient.js'

export const getPaymentConfig = (_req, res) => {
  const enabled = razorpayClient.isConfigured()
  res.json({
    enabled,
    ...(enabled ? { keyId: razorpayClient.getKeyId(), mode: 'test' } : {}),
  })
}

export const createPaymentOrder = async (req, res) => {
  const paymentOrder = await paymentService.createPaymentOrder({
    body: req.body ?? {},
    user: req.user,
    idempotencyKey: req.get('Idempotency-Key'),
  })
  res.status(201).json(paymentOrder)
}

export const verifyPayment = async (req, res) => {
  res.json(await paymentService.verifyPayment(req.body ?? {}))
}

export const markPaymentFailed = async (req, res) => {
  res.json(await paymentService.markPaymentFailed(
    req.body?.razorpay_order_id,
    req.body?.cancellation_token
  ))
}
