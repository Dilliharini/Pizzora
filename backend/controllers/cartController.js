import Cart from '../models/Cart.js'
import { totalsFromSubtotal } from '../config/pricing.js'
import { parseItems, priceItems } from '../services/pricingService.js'

// Cart view returned by every cart endpoint. Prices always come fresh from the database.
async function cartView(items, { lenient }) {
  const { lines, subtotal } = await priceItems(items, { lenient })
  return {
    items: lines.map((line) => {
      const visibleLine = { ...line }
      delete visibleLine.ingredientUsage
      return visibleLine
    }),
    totals: totalsFromSubtotal(subtotal),
  }
}

// POST /api/cart/quote   { items: [...] }   (public, nothing is saved)
// Server-calculated prices and totals for a set of items, e.g. for the cart/checkout screens.
export const quote = async (req, res) => {
  const items = parseItems(req.body?.items, { allowEmpty: true })
  res.json(await cartView(items, { lenient: false }))
}

// GET /api/cart   (logged in)
export const getCart = async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id })
  // Lenient: items whose pizza was removed since being saved come back flagged, not as errors.
  res.json(await cartView(cart?.items.map((i) => i.toObject()) ?? [], { lenient: true }))
}

// PUT /api/cart   { items: [...] }   (logged in; replaces the saved cart)
export const saveCart = async (req, res) => {
  const items = parseItems(req.body?.items, { allowEmpty: true })
  const view = await cartView(items, { lenient: false }) // refuse unknown/unavailable items
  await Cart.findOneAndUpdate({ user: req.user._id }, { items }, { upsert: true, setDefaultsOnInsert: true })
  res.json(view)
}

// DELETE /api/cart   (logged in)
export const clearCart = async (req, res) => {
  await Cart.deleteOne({ user: req.user._id })
  res.status(204).end()
}
