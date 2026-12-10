import Product from '../models/Product.js'
import ApiError from '../utils/ApiError.js'

const INVENTORY_FIELDS = 'slug name stockQuantity lowStockThreshold isAvailable'

function parseInventoryUpdate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw ApiError.badRequest('Request body must be an object')
  }
  const updates = {}
  for (const field of ['stockQuantity', 'lowStockThreshold']) {
    if (body[field] === undefined) continue
    if (!Number.isSafeInteger(body[field]) || body[field] < 0) {
      throw ApiError.badRequest(`${field} must be a non-negative whole number`)
    }
    updates[field] = body[field]
  }
  if (!Object.keys(updates).length) {
    throw ApiError.badRequest('Provide stockQuantity and/or lowStockThreshold')
  }
  return updates
}

export async function listInventory() {
  return Product.find().select(INVENTORY_FIELDS).sort({ name: 1 }).lean()
}

export async function listLowStock() {
  return Product.find({ $expr: { $lte: ['$stockQuantity', '$lowStockThreshold'] } })
    .select(INVENTORY_FIELDS)
    .sort({ stockQuantity: 1, name: 1 })
    .lean()
}

export async function listOutOfStock() {
  return Product.find({ stockQuantity: 0 }).select(INVENTORY_FIELDS).sort({ name: 1 }).lean()
}

export async function updateInventory(slug, body) {
  const updates = parseInventoryUpdate(body)
  const product = await Product.findOneAndUpdate(
    { slug: String(slug).toLowerCase() },
    { $set: updates },
    { new: true, runValidators: true }
  )
    .select(INVENTORY_FIELDS)
    .lean()
  if (!product) throw ApiError.notFound('Product not found')
  return product
}
