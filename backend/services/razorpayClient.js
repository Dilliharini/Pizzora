import '../config/env.js'
import ApiError from '../utils/ApiError.js'

const API_URL = 'https://api.razorpay.com/v1'

function credentials() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || ''
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || ''
  if (!keyId || !keySecret || !keyId.startsWith('rzp_test_')) {
    throw new ApiError(503, 'Razorpay Test Mode is not configured on the server')
  }
  return { keyId, keySecret }
}

async function request(path, { method = 'GET', body } = {}) {
  const { keyId, keySecret } = credentials()
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new ApiError(502, 'Could not reach the Razorpay payment service')
  }

  if (!response.ok) {
    throw new ApiError(502, 'Razorpay could not complete the payment request')
  }
  return response.json()
}

export const razorpayClient = {
  isConfigured() {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || ''
    return !!keyId && !!process.env.RAZORPAY_KEY_SECRET?.trim() && keyId.startsWith('rzp_test_')
  },
  getKeyId() {
    return credentials().keyId
  },
  createOrder({ amount, currency, receipt }) {
    return request('/orders', { method: 'POST', body: { amount, currency, receipt } })
  },
  getPayment(paymentId) {
    return request(`/payments/${encodeURIComponent(paymentId)}`)
  },
  getOrderPayments(orderId) {
    return request(`/orders/${encodeURIComponent(orderId)}/payments`)
  },
  capturePayment(paymentId, { amount, currency }) {
    return request(`/payments/${encodeURIComponent(paymentId)}/capture`, {
      method: 'POST',
      body: { amount, currency },
    })
  },
  refundPayment(paymentId, amount) {
    return request(`/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      body: { amount },
    })
  },
}
