import {
  listInventory,
  listLowStock,
  listOutOfStock,
  updateInventory,
} from '../services/inventoryService.js'
import ApiError from '../utils/ApiError.js'

export const getInventory = async (_req, res) => {
  res.json(await listInventory())
}

export const getLowStock = async (_req, res) => {
  res.json(await listLowStock())
}

export const getOutOfStock = async (_req, res) => {
  res.json(await listOutOfStock())
}

export const patchInventory = async (req, res) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(req.params.id)) {
    throw ApiError.notFound('Product not found')
  }
  res.json(await updateInventory(req.params.id, req.body))
}
