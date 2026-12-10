import Product from '../models/Product.js'
import { CUSTOM_BASE_PRICE } from '../config/pricing.js'
import ApiError from '../utils/ApiError.js'
import { getIngredientAvailability, getIngredientUsage, listBuilderOptionsWithIngredients } from './builderIngredientService.js'

export const MAX_LINES = 30
export const MAX_QTY = 20
const MAX_TOPPINGS = 12

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 80

// Validates the *shape* of submitted items and reduces each one to a minimal selection:
//   { productId, qty }                              a menu pizza
//   { custom: { ids: { base, sauce, cheese, toppings[] } }, qty }   a builder pizza
// Anything else (client-sent name, price, totals...) is dropped on purpose.
// Accepts the frontend cart item shape as-is ({ id, qty, custom: { ids } , ...ignored }).
export function parseItems(raw, { allowEmpty = false } = {}) {
  const errors = []
  const bad = (field, message) => errors.push({ field, message })

  if (!Array.isArray(raw)) throw ApiError.badRequest('Validation failed', [{ field: 'items', message: 'items must be an array' }])
  if (!allowEmpty && raw.length === 0) bad('items', 'Add at least one item')
  if (raw.length > MAX_LINES) bad('items', `At most ${MAX_LINES} different items per order`)

  const items = []
  raw.slice(0, MAX_LINES).forEach((item, i) => {
    const at = `items[${i}]`
    if (!isObject(item)) return bad(at, 'Invalid item')
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_QTY) {
      bad(`${at}.qty`, `Quantity must be a whole number from 1 to ${MAX_QTY}`)
    }

    if (isObject(item.custom) && isObject(item.custom.ids)) {
      const { base, sauce, cheese, toppings = [] } = item.custom.ids
      if (![base, sauce, cheese].every(isId)) return bad(`${at}.custom`, 'A custom pizza needs a base, sauce and cheese')
      if (!Array.isArray(toppings) || toppings.length > MAX_TOPPINGS || !toppings.every(isId)) {
        return bad(`${at}.custom.toppings`, 'Invalid toppings')
      }
      if (new Set(toppings).size !== toppings.length) return bad(`${at}.custom.toppings`, 'Duplicate toppings are not allowed')
      items.push({ custom: { ids: { base, sauce, cheese, toppings: [...toppings] } }, qty: item.qty })
    } else {
      const productId = item.productId ?? item.id
      if (!isId(productId)) return bad(`${at}.productId`, 'productId is required')
      items.push({ productId: productId.toLowerCase(), qty: item.qty })
    }
  })

  if (errors.length) throw ApiError.badRequest('Validation failed', errors)
  return items
}

// Prices selections from the database. Two modes:
//   strict (default): an unknown/unavailable product or option is a 400 error
//   lenient: the line is returned flagged { unavailable: true } and left out of the subtotal
//            (used for saved carts, where the menu may have changed since).
export async function priceItems(items, { lenient = false } = {}) {
  const slugs = [...new Set(items.filter((i) => i.productId).map((i) => i.productId))]
  const [products, optionsWithIngredients] = await Promise.all([
    slugs.length ? Product.find({ slug: { $in: slugs }, isAvailable: true }) : [],
    items.some((i) => i.custom) ? listBuilderOptionsWithIngredients() : [],
  ])
  const productBySlug = new Map(products.map((p) => [p.slug, p]))
  const optionByKey = new Map(optionsWithIngredients.map(({ option, ingredient }) => {
    const availability = getIngredientAvailability(ingredient)
    return [
      `${option.type}:${option.optionId}`,
      {
        ...option.toObject(),
        ingredientAvailable: availability.available,
        ingredientUsage: ingredient ? {
          ingredientId: String(ingredient._id),
          name: ingredient.name,
          unit: ingredient.unit,
          usagePerPizza: getIngredientUsage(ingredient),
        } : null,
      },
    ]
  }))

  const errors = []
  const lines = []
  let subtotal = 0

  items.forEach((item, i) => {
    const fail = (field, message, extra) => {
      if (!lenient) return errors.push({ field: `items[${i}]${field}`, message })
      lines.push({ type: item.custom ? 'custom' : 'product', ...(item.productId ? { id: item.productId } : {}), qty: item.qty, unavailable: true, reason: message, ...extra })
    }

    if (item.productId) {
      const product = productBySlug.get(item.productId)
      if (!product) return fail('.productId', `"${item.productId}" is not available`)
      const lineTotal = product.price * item.qty
      subtotal += lineTotal
      lines.push({ type: 'product', id: product.slug, name: product.name, price: product.price, qty: item.qty, lineTotal, image: product.image })
      return
    }

    const { base, sauce, cheese, toppings } = item.custom.ids
    const b = optionByKey.get(`base:${base}`)
    const s = optionByKey.get(`sauce:${sauce}`)
    const c = optionByKey.get(`cheese:${cheese}`)
    const t = toppings.map((id) => optionByKey.get(`topping:${id}`))
    if (!b || !s || !c || t.some((x) => !x) || [b, s, c, ...t].some((x) => !x.ingredientAvailable)) {
      return fail('.custom', 'One or more ingredients are not available')
    }

    const price = CUSTOM_BASE_PRICE + b.price + s.price + c.price + t.reduce((sum, x) => sum + x.price, 0)
    const lineTotal = price * item.qty
    subtotal += lineTotal
    lines.push({
      type: 'custom',
      name: `Custom Pizza (${b.name.split(' ')[0]} base)`, // same naming as the frontend builder
      price,
      qty: item.qty,
      lineTotal,
      ingredientUsage: [b, s, c, ...t].map((option) => option.ingredientUsage),
      custom: { base: b.name, sauce: s.name, cheese: c.name, toppings: t.map((x) => x.name), ids: { base, sauce, cheese, toppings } },
    })
  })

  if (errors.length) throw ApiError.badRequest('Some items cannot be ordered', errors)
  return { lines, subtotal }
}
