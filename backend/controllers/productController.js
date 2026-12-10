import Product from '../models/Product.js'
import { getIngredientAvailability, listBuilderOptionsWithIngredients } from '../services/builderIngredientService.js'
import { CUSTOM_BASE_PRICE } from '../config/pricing.js'
import { findCategory } from '../services/categoryService.js'
import ApiError from '../utils/ApiError.js'
import escapeRegex from '../utils/escapeRegex.js'
import slugify, { SLUG_RE } from '../utils/slugify.js'
import { isPlainNumber, isString } from '../utils/validators.js'

const POPULATE = { path: 'category', select: 'name slug' }
const SORTS = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1 },
  popular: { reviews: -1 },
}
const isAdmin = (req) => req.user?.role === 'admin'

// Validates and whitelists product input. Only known fields are ever copied, and each is
// type-checked, so request bodies cannot inject operators or unexpected fields.
function parseProduct(body = {}, { partial = false } = {}) {
  const errors = []
  const data = {}
  const has = (k) => body[k] !== undefined
  const bad = (field, message) => errors.push({ field, message })

  if (!partial || has('name')) {
    if (!isString(body.name, { min: 2, max: 100 })) bad('name', 'Name must be 2-100 characters')
    else data.name = body.name.trim()
  }
  if (!partial || has('description')) {
    if (!isString(body.description, { min: 1, max: 500 })) bad('description', 'Description is required (max 500 characters)')
    else data.description = body.description.trim()
  }
  if (!partial || has('price')) {
    if (!isPlainNumber(body.price) || body.price < 0 || body.price > 100000) bad('price', 'Price must be a number between 0 and 100000')
    else data.price = body.price
  }
  if (!partial || has('veg')) {
    if (typeof body.veg !== 'boolean') bad('veg', 'veg must be true or false')
    else data.veg = body.veg
  }
  if (has('tags')) {
    const ok = Array.isArray(body.tags) && body.tags.length <= 10 && body.tags.every((t) => isString(t, { max: 30 }))
    if (!ok) bad('tags', 'tags must be an array of up to 10 short strings')
    else data.tags = body.tags.map((t) => t.trim())
  }
  if (has('image')) {
    if (typeof body.image !== 'string' || body.image.length > 500 || (body.image && !/^(https?:\/\/|\/)/.test(body.image))) {
      bad('image', 'image must be an http(s) URL or a path starting with /')
    } else data.image = body.image.trim()
  }
  if (has('isAvailable')) {
    if (typeof body.isAvailable !== 'boolean') bad('isAvailable', 'isAvailable must be true or false')
    else data.isAvailable = body.isAvailable
  }
  for (const field of ['stockQuantity', 'lowStockThreshold']) {
    if (!has(field)) continue
    if (!Number.isSafeInteger(body[field]) || body[field] < 0) {
      bad(field, `${field} must be a non-negative whole number`)
    } else data[field] = body[field]
  }
  if (!partial || has('category')) {
    if (!isString(body.category, { max: 50 })) bad('category', 'category (name or slug) is required')
  }
  if (errors.length) throw ApiError.badRequest('Validation failed', errors)
  return data
}

async function resolveCategoryOrThrow(value) {
  const category = await findCategory(value)
  if (!category) throw ApiError.badRequest('Validation failed', [{ field: 'category', message: 'Unknown category' }])
  return category
}

// GET /api/products?category=&veg=&search=&sort=price_asc|price_desc|rating|popular
// Returns a plain array (what the frontend's productService.getProducts() expects).
export const listProducts = async (req, res) => {
  const q = req.query
  const filter = {}
  if (!(isAdmin(req) && q.includeUnavailable === 'true')) filter.isAvailable = true
  if (typeof q.category === 'string' && q.category.trim()) {
    const category = await findCategory(q.category)
    if (!category) return res.json([])
    filter.category = category._id
  }
  if (q.veg === 'true') filter.veg = true
  else if (q.veg === 'false') filter.veg = false
  if (typeof q.search === 'string' && q.search.trim()) {
    const rx = new RegExp(escapeRegex(q.search.trim().slice(0, 50)), 'i')
    filter.$or = [{ name: rx }, { description: rx }]
  }
  const sort = SORTS[q.sort] ?? { sortOrder: 1, createdAt: 1 }
  const products = await Product.find(filter).sort(sort).populate(POPULATE)
  const includeAdminFields = isAdmin(req) && q.includeUnavailable === 'true'
  res.json(products.map((product) => {
    const data = product.toJSON()
    if (includeAdminFields) {
      data.stockQuantity = product.stockQuantity
      data.lowStockThreshold = product.lowStockThreshold
    }
    return data
  }))
}

// GET /api/products/builder-options
// Shape matches the frontend's pizzaBuilderOptions, plus customBasePrice.
export const getBuilderOptions = async (_req, res) => {
  const options = await listBuilderOptionsWithIngredients()
  const group = (type) =>
    options.filter(({ option }) => option.type === type).map(({ option, ingredient }) => ({
      id: option.optionId,
      name: option.name,
      price: option.price,
      ...getIngredientAvailability(ingredient),
    }))
  res.json({
    bases: group('base'),
    sauces: group('sauce'),
    cheeses: group('cheese'),
    toppings: group('topping'),
    customBasePrice: CUSTOM_BASE_PRICE,
  })
}

// GET /api/products/:id   (id = slug)
export const getProduct = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.id.toLowerCase() }).populate(POPULATE)
  if (!product || (!product.isAvailable && !isAdmin(req))) throw ApiError.notFound('Pizza not found')
  res.json(product)
}

// POST /api/products   (admin)
export const createProduct = async (req, res) => {
  const data = parseProduct(req.body, { partial: false })
  const category = await resolveCategoryOrThrow(req.body.category)
  const slug = req.body.slug !== undefined ? String(req.body.slug).toLowerCase() : slugify(data.name)
  if (!SLUG_RE.test(slug)) throw ApiError.badRequest('Validation failed', [{ field: 'slug', message: 'Invalid slug' }])
  const product = await Product.create({ ...data, slug, category: category._id })
  res.status(201).json(await product.populate(POPULATE))
}

// PATCH /api/products/:id   (admin; the slug/id never changes)
export const updateProduct = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.id.toLowerCase() })
  if (!product) throw ApiError.notFound('Pizza not found')
  const data = parseProduct(req.body, { partial: true })
  if (req.body.category !== undefined) data.category = (await resolveCategoryOrThrow(req.body.category))._id
  Object.assign(product, data)
  await product.save()
  res.json(await product.populate(POPULATE))
}

// DELETE /api/products/:id   (admin)
export const deleteProduct = async (req, res) => {
  // Keep the product document: order items reference its slug and must remain auditable.
  const product = await Product.findOneAndUpdate(
    { slug: req.params.id.toLowerCase() },
    { $set: { isAvailable: false } },
    { new: true }
  )
  if (!product) throw ApiError.notFound('Pizza not found')
  res.status(204).end()
}
