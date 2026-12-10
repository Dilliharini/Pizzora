import {
  createIngredient,
  deleteIngredient,
  getIngredient,
  listIngredients,
  listLowStockIngredients,
  listOutOfStockIngredients,
  updateIngredient,
  updateIngredientStock,
  updateIngredientThreshold,
} from '../services/ingredientService.js'

export const getIngredients = async (_req, res) => {
  res.json(await listIngredients())
}

export const getLowStockIngredients = async (_req, res) => {
  res.json(await listLowStockIngredients())
}

export const getOutOfStockIngredients = async (_req, res) => {
  res.json(await listOutOfStockIngredients())
}

export const getIngredientById = async (req, res) => {
  res.json(await getIngredient(req.params.id))
}

export const postIngredient = async (req, res) => {
  res.status(201).json(await createIngredient(req.body))
}

export const patchIngredient = async (req, res) => {
  res.json(await updateIngredient(req.params.id, req.body))
}

export const patchIngredientStock = async (req, res) => {
  res.json(await updateIngredientStock(req.params.id, req.body))
}

export const patchIngredientThreshold = async (req, res) => {
  res.json(await updateIngredientThreshold(req.params.id, req.body))
}

export const removeIngredient = async (req, res) => {
  const result = await deleteIngredient(req.params.id)
  if (!result.softDeleted) return res.status(204).end()
  res.json({ deleted: true, softDeleted: true, ingredient: result.ingredient })
}