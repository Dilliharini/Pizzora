import Order from '../models/Order.js'
import { createOrder, normalizeOrderId } from '../services/orderService.js'
import ApiError from '../utils/ApiError.js'

// POST /api/orders   (guests allowed; if logged in the order is linked to the account)
// Returns the created order itself (the frontend reads order.id to open tracking).
export const placeOrder = async (req, res) => {
  const order = await createOrder({ body: req.body ?? {}, user: req.user })
  res.status(201).json(order)
}

// GET /api/orders/my-orders   (logged in)
export const getMyOrders = async (req, res) => {
  res.json(await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100))
}

// GET /api/orders/:id
// Owner or admin: the full order. Anyone else: a reduced tracking view (no name/phone,
// masked address), because order ids are sequential and therefore guessable.
export const getOrder = async (req, res) => {
  const orderId = normalizeOrderId(req.params.id)
  const order = orderId && (await Order.findOne({ orderId }))
  if (!order) throw ApiError.notFound('Order not found')

  const isAdmin = req.user?.role === 'admin'
  const isOwner = req.user && order.user && String(order.user) === String(req.user._id)
  res.json(isAdmin || isOwner ? order : order.toPublicView())
}
