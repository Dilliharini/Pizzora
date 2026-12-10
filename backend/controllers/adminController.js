import Order, { ORDER_STATUSES, PAYMENT_STATUSES } from '../models/Order.js'
import { advanceOrderStatus, cancelOrder, changePaymentStatus, normalizeOrderId } from '../services/orderService.js'
import { getDashboard } from '../services/dashboardService.js'
import ApiError from '../utils/ApiError.js'
import escapeRegex from '../utils/escapeRegex.js'

const requireOrderId = (value) => {
  const id = normalizeOrderId(value)
  if (!id) throw ApiError.notFound('Order not found')
  return id
}

// GET /api/admin/orders?status=&paymentStatus=&search=&limit=
// Plain array, newest first (what the frontend's admin orders table expects).
export const listOrders = async (req, res) => {
  const { status, paymentStatus, search } = req.query
  const filter = {}
  if (ORDER_STATUSES.includes(status)) filter.status = status
  if (PAYMENT_STATUSES.includes(paymentStatus)) filter.paymentStatus = paymentStatus
  if (typeof search === 'string' && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim().slice(0, 50)), 'i')
    filter.$or = [{ orderId: rx }, { customer: rx }]
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 500)
  res.json(await Order.find(filter).sort({ createdAt: -1 }).limit(limit))
}

// PATCH /api/admin/orders/:id/status   { status }
export const updateOrderStatus = async (req, res) => {
  res.json(await advanceOrderStatus(requireOrderId(req.params.id), req.body?.status))
}

// PATCH /api/admin/orders/:id/cancel
export const cancelOrderByAdmin = async (req, res) => {
  res.json(await cancelOrder(requireOrderId(req.params.id)))
}

// PATCH /api/admin/orders/:id/payment   { paymentStatus }
export const updatePaymentStatus = async (req, res) => {
  res.json(await changePaymentStatus(requireOrderId(req.params.id), req.body?.paymentStatus))
}

// GET /api/admin/dashboard
export const dashboard = async (_req, res) => {
  res.json(await getDashboard())
}
