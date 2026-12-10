import Category from '../models/Category.js'
import Product from '../models/Product.js'
import { findCategory } from '../services/categoryService.js'
import ApiError from '../utils/ApiError.js'
import slugify from '../utils/slugify.js'
import { isPlainNumber, isString } from '../utils/validators.js'

function parseCategory(body = {}, { partial = false } = {}) {
  const errors = []
  const data = {}
  const has = (k) => body[k] !== undefined

  if (!partial || has('name')) {
    if (!isString(body.name, { min: 2, max: 50 })) errors.push({ field: 'name', message: 'Name must be 2-50 characters' })
    else data.name = body.name.trim()
  }
  if (has('description')) {
    if (typeof body.description !== 'string' || body.description.length > 200) {
      errors.push({ field: 'description', message: 'Description must be text up to 200 characters' })
    } else data.description = body.description.trim()
  }
  if (has('isActive')) {
    if (typeof body.isActive !== 'boolean') errors.push({ field: 'isActive', message: 'isActive must be true or false' })
    else data.isActive = body.isActive
  }
  if (has('sortOrder')) {
    if (!isPlainNumber(body.sortOrder)) errors.push({ field: 'sortOrder', message: 'sortOrder must be a number' })
    else data.sortOrder = body.sortOrder
  }
  if (errors.length) throw ApiError.badRequest('Validation failed', errors)
  return data
}

// GET /api/categories   (public; admins can add ?includeInactive=true)
export const listCategories = async (req, res) => {
  const filter = req.user?.role === 'admin' && req.query.includeInactive === 'true' ? {} : { isActive: true }
  res.json(await Category.find(filter).sort({ sortOrder: 1, name: 1 }))
}

// GET /api/categories/:id   (id = slug)
export const getCategory = async (req, res) => {
  const category = await Category.findOne({ slug: req.params.id.toLowerCase() })
  if (!category || (!category.isActive && req.user?.role !== 'admin')) throw ApiError.notFound('Category not found')
  res.json(category)
}

// POST /api/categories   (admin)
export const createCategory = async (req, res) => {
  const data = parseCategory(req.body, { partial: false })
  const slug = slugify(data.name)
  if (!slug) throw ApiError.badRequest('Name must contain letters or numbers')
  if (await findCategory(data.name)) throw ApiError.conflict('A category with that name already exists')
  const category = await Category.create({ ...data, slug })
  res.status(201).json(category)
}

// PATCH /api/categories/:id   (admin; the slug/id never changes)
export const updateCategory = async (req, res) => {
  const category = await Category.findOne({ slug: req.params.id.toLowerCase() })
  if (!category) throw ApiError.notFound('Category not found')
  const data = parseCategory(req.body, { partial: true })
  if (data.name && data.name.toLowerCase() !== category.name.toLowerCase()) {
    const clash = await findCategory(data.name)
    if (clash && String(clash._id) !== String(category._id)) {
      throw ApiError.conflict('A category with that name already exists')
    }
  }
  Object.assign(category, data)
  await category.save()
  res.json(category)
}

// DELETE /api/categories/:id   (admin; refused while products still use it)
export const deleteCategory = async (req, res) => {
  const category = await Category.findOne({ slug: req.params.id.toLowerCase() })
  if (!category) throw ApiError.notFound('Category not found')
  if (await Product.exists({ category: category._id })) {
    throw ApiError.conflict('This category still has products. Move or delete them first.')
  }
  await category.deleteOne()
  res.status(204).end()
}
