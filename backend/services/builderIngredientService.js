import BuilderOption from '../models/BuilderOption.js'
import Ingredient, { DEFAULT_INGREDIENT_USAGE } from '../models/Ingredient.js'
import { quantityToUnits } from '../utils/ingredientQuantity.js'

export function getIngredientUsage(ingredient) {
  return ingredient?.usagePerPizza ?? DEFAULT_INGREDIENT_USAGE[ingredient?.category] ?? 1
}

export function getIngredientAvailability(ingredient) {
  if (!ingredient || !ingredient.isActive || quantityToUnits(ingredient.currentStock) < quantityToUnits(getIngredientUsage(ingredient))) {
    return { available: false, status: 'Out of Stock' }
  }
  return {
    available: true,
    status: quantityToUnits(ingredient.currentStock) <= quantityToUnits(ingredient.lowStockThreshold) ? 'Low Stock' : 'In Stock',
  }
}

export async function listBuilderOptionsWithIngredients() {
  const [options, ingredients] = await Promise.all([
    BuilderOption.find({ isActive: true }).populate('ingredient').sort({ sortOrder: 1 }),
    Ingredient.find().select('name category currentStock lowStockThreshold usagePerPizza isActive').lean(),
  ])
  const ingredientByName = new Map(ingredients.map((ingredient) => [ingredient.name.toLowerCase(), ingredient]))

  return options.map((option) => ({
    option,
    ingredient: option.ingredient || ingredientByName.get(option.name.toLowerCase()) || null,
  }))
}