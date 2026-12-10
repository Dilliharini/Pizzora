import test from 'node:test'
import assert from 'node:assert/strict'
import Ingredient from '../models/Ingredient.js'
import { getIngredientAvailability } from '../services/builderIngredientService.js'
import { parseIngredient } from '../services/ingredientService.js'
import { collectIngredientDeductions, getBuilderOptionSelections, validateBuilderOptionSelections } from '../services/orderService.js'
import { adjustQuantityStockPipeline, quantityStockExpression, quantityToUnits, unitsToQuantity } from '../utils/ingredientQuantity.js'

const validPayload = {
  name: 'Mozzarella',
  category: 'Cheese',
  unit: 'grams',
  currentStock: 250.5,
  lowStockThreshold: 40,
}

test('ingredient payloads accept fractional stock and normalize units', () => {
  assert.deepEqual(parseIngredient({ ...validPayload, unit: ' Grams ' }), {
    ...validPayload,
    unit: 'grams',
    usagePerPizza: 80,
  })
})

test('ingredient payloads reject invalid categories, negative stock and unknown fields', () => {
  assert.throws(() => parseIngredient({ ...validPayload, category: 'Toppings' }), { statusCode: 400 })
  assert.throws(() => parseIngredient({ ...validPayload, currentStock: -1 }), { statusCode: 400 })
  assert.throws(() => parseIngredient({ ...validPayload, unexpected: true }), { statusCode: 400 })
})

test('ingredient creation applies unit-aware portion defaults and accepts overrides', () => {
  const sauce = parseIngredient({ name: 'Tomato Sauce', category: 'Sauce', unit: 'millilitres' })
  const vegetables = parseIngredient({ name: 'Onion', category: 'Vegetables', unit: 'grams', usagePerPizza: 18.5 })
  assert.equal(sauce.usagePerPizza, 30)
  assert.equal(vegetables.usagePerPizza, 18.5)
  assert.throws(() => parseIngredient({ name: 'Bad portion', category: 'Cheese', unit: 'grams', usagePerPizza: 0 }), { statusCode: 400 })
})

test('stock and threshold endpoints accept only their own numeric field', () => {
  assert.deepEqual(parseIngredient({ currentStock: 1.25 }, { partial: true, allowedFields: ['currentStock'] }), {
    currentStock: 1.25,
  })
  assert.deepEqual(parseIngredient({ lowStockThreshold: 0 }, { partial: true, allowedFields: ['lowStockThreshold'] }), {
    lowStockThreshold: 0,
  })
  assert.throws(() => parseIngredient({ currentStock: -0.5 }, { partial: true, allowedFields: ['currentStock'] }), { statusCode: 400 })
  assert.throws(() => parseIngredient({ currentStock: 1, unit: 'grams' }, { partial: true, allowedFields: ['currentStock'] }), { statusCode: 400 })
})

test('ingredient names have a case-insensitive unique index', () => {
  const [keys, options] = Ingredient.schema.indexes().find(([fields]) => fields.name)
  assert.deepEqual(keys, { name: 1 })
  assert.equal(options.unique, true)
  assert.equal(options.collation.strength, 2)
})

test('builder availability reflects active state, stock and low-stock threshold', () => {
  assert.deepEqual(getIngredientAvailability({ isActive: true, currentStock: 12, lowStockThreshold: 3 }), {
    available: true,
    status: 'In Stock',
  })
  assert.deepEqual(getIngredientAvailability({ isActive: true, currentStock: 2, lowStockThreshold: 3 }), {
    available: true,
    status: 'Low Stock',
  })
  assert.equal(getIngredientAvailability({ isActive: false, currentStock: 8, lowStockThreshold: 2 }).available, false)
  assert.equal(getIngredientAvailability({ isActive: true, currentStock: 0, lowStockThreshold: 0 }).status, 'Out of Stock')
  assert.equal(getIngredientAvailability({ isActive: true, currentStock: 80, lowStockThreshold: 80, usagePerPizza: 10 }).status, 'Low Stock')
  assert.equal(getIngredientAvailability({ isActive: true, currentStock: 9, lowStockThreshold: 0, usagePerPizza: 10 }).available, false)
})

test('scaled ingredient quantities handle 0.1 times 3 against 0.3 stock', () => {
  const requiredUnits = quantityToUnits(0.1) * 3
  assert.equal(requiredUnits, quantityToUnits(0.3))
  assert.equal(quantityToUnits(0.3) >= requiredUnits, true)
  assert.equal(unitsToQuantity(requiredUnits), 0.3)
})

test('multiple fractional portions preserve exact exhaustion and restoration', () => {
  const requiredUnits = quantityToUnits(0.1) * 3 + quantityToUnits(0.2) * 2
  const stockUnits = quantityToUnits(0.7)
  assert.equal(requiredUnits, stockUnits)
  assert.equal(unitsToQuantity(stockUnits - requiredUnits), 0)
  assert.equal(unitsToQuantity(0 + requiredUnits), 0.7)
})

test('order deduction aggregation combines repeated fractional ingredient portions exactly', async () => {
  const ingredientId = '507f1f77bcf86cd799439011'
  const lines = [
    { custom: { ids: {} }, qty: 3, ingredientUsage: [{ ingredientId, name: 'Sauce', unit: 'millilitres', usagePerPizza: 0.1 }] },
    { custom: { ids: {} }, qty: 2, ingredientUsage: [{ ingredientId, name: 'Sauce', unit: 'millilitres', usagePerPizza: 0.2 }] },
  ]
  const [deduction] = await collectIngredientDeductions(lines)
  assert.equal(deduction.quantityUnits, 700000)
  assert.equal(deduction.quantity, 0.7)
})

test('scaled quantities reject insufficient stock and normalize floating point noise', () => {
  assert.equal(quantityToUnits(0.299999) < quantityToUnits(0.3), true)
  assert.equal(unitsToQuantity(quantityToUnits(0.30000000000000004)), 0.3)
  assert.deepEqual(quantityStockExpression('currentStock'), {
    $trunc: { $add: [{ $multiply: ['$currentStock', 1_000_000] }, 0.5] },
  })
  const pipeline = adjustQuantityStockPipeline('currentStock', -300000)
  const stockUpdate = pipeline[0].$set.currentStock.$divide
  assert.equal(stockUpdate[1], 1_000_000)
  assert.equal(stockUpdate[0].$add[1], -300000)
  assert.deepEqual(stockUpdate[0].$add[0], quantityStockExpression('currentStock'))
})

test('quoted builder option selections require active options and the same ingredient references', () => {
  const line = {
    custom: { ids: { base: 'thin', sauce: 'tomato', cheese: 'mozzarella', toppings: ['onion'] } },
    ingredientUsage: [
      { ingredientId: 'ingredient-base', name: 'Thin Crust' },
      { ingredientId: 'ingredient-sauce', name: 'Tomato Sauce' },
      { ingredientId: 'ingredient-cheese', name: 'Mozzarella' },
      { ingredientId: 'ingredient-onion', name: 'Onion' },
    ],
  }
  const selections = getBuilderOptionSelections([line])
  const activeOptions = selections.map((selection) => ({
    ...selection,
    ingredient: selection.ingredientId,
    isActive: true,
  }))
  assert.doesNotThrow(() => validateBuilderOptionSelections([line], activeOptions))
  assert.throws(() => validateBuilderOptionSelections([line], activeOptions.map((option, index) =>
    index === 1 ? { ...option, isActive: false } : option
  )), { statusCode: 409 })
  assert.throws(() => validateBuilderOptionSelections([line], activeOptions.slice(1)), { statusCode: 409 })
  assert.throws(() => validateBuilderOptionSelections([line], activeOptions.map((option, index) =>
    index === 0 ? { ...option, ingredient: 'different-ingredient' } : option
  )), { statusCode: 409 })
})