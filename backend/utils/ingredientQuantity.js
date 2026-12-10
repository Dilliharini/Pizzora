export const INGREDIENT_QUANTITY_SCALE = 1_000_000

// Ingredient amounts are rounded to the nearest millionth of their declared unit.
export function quantityToUnits(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError('Ingredient quantity must be a non-negative finite number')
  }
  const units = Math.round(value * INGREDIENT_QUANTITY_SCALE)
  if (!Number.isSafeInteger(units)) throw new RangeError('Ingredient quantity exceeds supported precision')
  return units
}

export function unitsToQuantity(units) {
  if (!Number.isSafeInteger(units) || units < 0) throw new RangeError('Ingredient quantity units are invalid')
  return Number((units / INGREDIENT_QUANTITY_SCALE).toFixed(6))
}

export function quantityStockExpression(field) {
  return {
    $trunc: {
      $add: [{ $multiply: [`$${field}`, INGREDIENT_QUANTITY_SCALE] }, 0.5],
    },
  }
}

export function adjustQuantityStockPipeline(field, deltaUnits) {
  if (!Number.isSafeInteger(deltaUnits)) throw new RangeError('Ingredient stock delta is invalid')
  return [{
    $set: {
      [field]: {
        $divide: [
          { $add: [quantityStockExpression(field), deltaUnits] },
          INGREDIENT_QUANTITY_SCALE,
        ],
      },
    },
  }]
}