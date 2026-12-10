import { api, USE_MOCK_DATA, mockLatency } from './api'

// Test-mode Razorpay flow. The backend owns provider credentials and verifies
// signatures; the browser receives only the public key id and checkout details.

export const paymentService = {
  async getConfig() {
    if (USE_MOCK_DATA) return { enabled: false }
    return api.get('/payments/config')
  },
  async createPaymentOrder(payload, idempotencyKey) {
    if (USE_MOCK_DATA) {
      await mockLatency(900)
      return { id: `pay_demo_${Math.random().toString(36).slice(2, 10)}`, demo: true }
    }
    return api.post('/payments/create-order', payload, { 'Idempotency-Key': idempotencyKey })
  },
  async verifyPayment(payload) {
    if (USE_MOCK_DATA) return { verified: true, demo: true }
    return api.post('/payments/verify', payload)
  },
  async markFailed(orderId, cancellationToken) {
    if (USE_MOCK_DATA) return { cancelled: true, demo: true }
    return api.post('/payments/failure', {
      razorpay_order_id: orderId,
      cancellation_token: cancellationToken,
    })
  },
  async loadCheckout() {
    if (USE_MOCK_DATA) return
    if (window.Razorpay) return
    if (!window.razorpayCheckoutPromise) {
      window.razorpayCheckoutPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://checkout.razorpay.com/v1/checkout.js'
        script.async = true
        script.onload = resolve
        script.onerror = () => {
          delete window.razorpayCheckoutPromise
          script.remove()
          reject(new Error('Could not load Razorpay Checkout. Check your connection and try again.'))
        }
        document.head.appendChild(script)
      })
    }
    await window.razorpayCheckoutPromise
  },
}
