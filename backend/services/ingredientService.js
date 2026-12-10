import mongoose from 'mongoose'
import BuilderOption from '../models/BuilderOption.js'
import Ingredient, { DEFAULT_INGREDIENT_USAGE } from '../models/Ingredient.js'
import Order from '../models/Order.js'
import ApiError from '../utils/ApiError.js'
import { quantityToUnits, quantityStockExpression, unitsToQuantity } from '../utils/ingredientQuantity.js'

const INGREDIENT_FIELDS = ['name', 'category', 'unit', 'currentStock', 'lowStockThreshold', 'usagePerPizza', 'isActive']
const CATEGORY_FIELD = {
  'Pizza Base': 'base',
  Sauce: 'sauce',
  Cheese: 'cheese',
  Vegetables: 'toppings',
}
const OPTION_FIELD = { base: 'base', sauce: 'sauce', cheese: 'cheese', topping: 'toppings' }

export function parseIngredient(body = {}, { partial = false, allowedFields = INGREDIENT_FIELDS } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw ApiError.badRequest('Request body must be an object')
  }

  const errors = []
  const data = {}
  const keys = Object.keys(body)
  const unknown = keys.filter((key) => !allowedFields.includes(key))
  for (const key of unknown) errors.push({ field: key, message: 'Unknown field' })

  const has = (field) => body[field] !== undefined
  const required = (field, message) => {
    if (!partial && !has(field)) errors.push({ field, message })
  }

  if (!partial || has('name')) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) {
      errors.push({ field: 'name', message: 'name must be a non-empty string up to 80 characters' })
    } else data.name = body.name.trim()
  } else required('name', 'name is required')

  if (!partial || has('category')) {
    if (typeof body.category !== 'string' || !Ingredient.schema.path('category').enumValues.includes(body.category)) {
      errors.push({ field: 'category', message: 'category must be a supported ingredient category' })
    } else data.category = body.category
  } else required('category', 'category is required')

  if (!partial || has('unit')) {
    if (typeof body.unit !== 'string' || !body.unit.trim() || body.unit.trim().length > 20) {
      errors.push({ field: 'unit', message: 'unit must be a non-empty string up to 20 characters' })
    } else data.unit = body.unit.trim().toLowerCase()
  } else required('unit', 'unit is required')

  for (const field of ['currentStock', 'lowStockThreshold']) {
    if (!has(field)) continue
    try {
      data[field] = unitsToQuantity(quantityToUnits(body[field]))
    } catch {
      errors.push({ field, message: `${field} must be a non-negative number` })
    }
  }

  if (has('usagePerPizza')) {
    try {
      const units = quantityToUnits(body.usagePerPizza)
      if (units <= 0) throw new RangeError('usagePerPizza must be positive')
      data.usagePerPizza = unitsToQuantity(units)
    } catch {
      errors.push({ field: 'usagePerPizza', message: 'usagePerPizza must be a positive number' })
    }
  } else if (!partial && data.category) {
    data.usagePerPizza = DEFAULT_INGREDIENT_USAGE[data.category]
  }

  if (has('isActive')) {
    if (typeof body.isActive !== 'boolean') errors.push({ field: 'isActive', message: 'isActive must be true or false' })
    else data.isActive = body.isActive
  }

  if (errors.length) throw ApiError.badRequest('Validation failed', errors)
  return data
}

function validateId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) throw ApiError.notFound('Ingredient not found')
}

async function assertUniqueName(name, excludeId) {
  const filter = { name }
  if (excludeId) filter._id = { $ne: excludeId }
  const duplicate = await Ingredient.findOne(filter)
    .collation({ locale: 'en', strength: 2 })
    .select('_id')
    .lean()
  if (duplicate) throw ApiError.conflict('An ingredient with this name already exists')
}

function handleDuplicateKey(error) {
  if (error?.code === 11000) throw ApiError.conflict('An ingredient with this name already exists')
  throw error
}

export async function listIngredients() {
  return Ingredient.find().sort({ category: 1, name: 1 })
}

export async function listLowStockIngredients() {
  return Ingredient.find({
    isActive: true,
    $expr: { $lte: [quantityStockExpression('currentStock'), quantityStockExpression('lowStockThreshold')] },
  }).sort({ currentStock: 1, name: 1 })
}

export async function listOutOfStockIngredients() {
  return Ingredient.find({
    isActive: true,
    $expr: { $lt: [quantityStockExpression('currentStock'), quantityStockExpression('usagePerPizza')] },
  }).sort({ currentStock: 1, name: 1 })
}

export async function getIngredient(id) {
  validateId(id)
  const ingredient = await Ingredient.findById(id)
  if (!ingredient) throw ApiError.notFound('Ingredient not found')
  return ingredient
}

export async function createIngredient(body) {
  const data = parseIngredient(body, { partial: false })
  await assertUniqueName(data.name)
  try {
    return await Ingredient.create(data)
  } catch (error) {
    handleDuplicateKey(error)
  }
}

export async function updateIngredient(id, body) {
  validateId(id)
  const data = parseIngredient(body, { partial: true })
  if (!Object.keys(data).length) throw ApiError.badRequest('Provide at least one ingredient field to update')
  if (data.name) await assertUniqueName(data.name, id)

  const ingredient = await Ingredient.findById(id)
  if (!ingredient) throw ApiError.notFound('Ingredient not found')
  Object.assign(ingredient, data)
  try {
    return await ingredient.save()
  } catch (error) {
    handleDuplicateKey(error)
  }
}

export async function updateIngredientStock(id, body) {
  const data = parseIngredient(body, { partial: true, allowedFields: ['currentStock'] })
  if (data.currentStock === undefined) throw ApiError.badRequest('currentStock is required')
  return updateIngredient(id, data)
}

export async function updateIngredientThreshold(id, body) {
  const data = parseIngredient(body, { partial: true, allowedFields: ['lowStockThreshold'] })
  if (data.lowStockThreshold === undefined) throw ApiError.badRequest('lowStockThreshold is required')
  return updateIngredient(id, data)
}

async function hasOrderHistory(ingredient) {
  const options = await BuilderOption.find({
    $or: [{ ingredient: ingredient._id }, { name: ingredient.name }],
  }).select('type optionId').lean()

  const fields = new Set([CATEGORY_FIELD[ingredient.category]])
  const historyQueries = []
  for (const option of options) {
    const field = OPTION_FIELD[option.type]
    if (field) {
      fields.add(field)
      historyQueries.push({ [`items.custom.ids.${field}`]: option.optionId })
    }
  }
  for (const field of fields) {
    if (field) historyQueries.push({ [`items.custom.${field}`]: ingredient.name })
  }

  return historyQueries.length > 0 && Boolean(await Order.exists({ $or: historyQueries }))
}

export async function deleteIngredient(id) {
  validateId(id)
  const ingredient = await Ingredient.findById(id)
  if (!ingredient) throw ApiError.notFound('Ingredient not found')

  if (await hasOrderHistory(ingredient)) {
    ingredient.isActive = false
    await ingredient.save()
    return { ingredient, softDeleted: true }
  }

  await ingredient.deleteOne()
  return { ingredient: null, softDeleted: false }
}