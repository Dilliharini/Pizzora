import { api, USE_MOCK_DATA, mockLatency } from './api'
import { mockOrders, ORDERS_STORAGE_KEY } from '../data/mockOrders'
import { mockWeeklyDashboard } from '../data/mockDashboard'
import { totalsFromSubtotal } from '../utils/format'

// In mock mode the live order data lives in OrderContext (persisted to
// localStorage). These functions read that same store so the shape matches what
// the real API will return. The contexts mark where each call plugs in.

function readLocalOrders() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY))
    if (Array.isArray(parsed)) return parsed
  } catch {
    /* fall through to seed data */
  }
  return structuredClone(mockOrders)
}

export const orderService = {
  // POST /api/orders
  async createOrder(payload) {
    if (USE_MOCK_DATA) {
      await mockLatency(600)
      return { ...payload, status: 'Order Received', demo: true }
    }
    return api.post('/orders', payload)
  },
  // GET /api/orders/:id
  async getOrder(id) {
    if (USE_MOCK_DATA) {
      await mockLatency(250)
      const order = readLocalOrders().find((o) => o.id.toUpperCase() === String(id).toUpperCase())
      if (!order) throw new Error('Order not found')
      return order
    }
    return api.get(`/orders/${encodeURIComponent(id)}`)
  },
  // GET /api/orders/my-orders
  async getMyOrders() {
    if (USE_MOCK_DATA) {
      await mockLatency(250)
      return readLocalOrders().filter((o) => o.source === 'customer')
    }
    return api.get('/orders/my-orders')
  },
  // GET /api/admin/orders
  async getAdminOrders() {
    if (USE_MOCK_DATA) {
      await mockLatency(350)
      return readLocalOrders()
    }
    return api.get('/admin/orders')
  },
  // PATCH /api/admin/orders/:id/status
  async updateOrderStatus(id, status) {
    if (USE_MOCK_DATA) return { id, status, demo: true } // OrderContext applies the change locally
    return api.patch(`/admin/orders/${encodeURIComponent(id)}/status`, { status })
  },
  async cancelOrder(id) {
    if (USE_MOCK_DATA) return { id, status: 'Cancelled', demo: true }
    return api.patch(`/admin/orders/${encodeURIComponent(id)}/cancel`, {})
  },
  // GET /api/admin/dashboard
  async getAdminDashboard() {
    if (USE_MOCK_DATA) {
      await mockLatency(350)
      const orders = readLocalOrders()
      return {
        totals: {
          orders: orders.length,
          revenue: orders.filter((o) => o.paymentStatus === 'Paid').reduce((s, o) => s + o.amount, 0),
          activeOrders: orders.filter((o) => o.status !== 'Delivered').length,
        },
        ...mockWeeklyDashboard,
        demo: true,
      }
    }
    return api.get('/admin/dashboard')
  },
  // The backend re-calculates totals on order creation; this mirrors its rules for the UI.
  estimateTotals(subtotal) {
    return totalsFromSubtotal(subtotal)
  },
}
