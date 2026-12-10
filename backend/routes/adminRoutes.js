import { Router } from 'express'
import {
  cancelOrderByAdmin,
  dashboard,
  listOrders,
  updateOrderStatus,
  updatePaymentStatus,
} from '../controllers/adminController.js'
import {
  getInventory,
  getLowStock,
  getOutOfStock,
  patchInventory,
} from '../controllers/inventoryController.js'
import {
  getLowStockIngredients,
  getOutOfStockIngredients,
  getIngredientById,
  getIngredients,
  patchIngredient,
  patchIngredientStock,
  patchIngredientThreshold,
  postIngredient,
  removeIngredient,
} from '../controllers/ingredientController.js'
import { protect, restrictTo } from '../middleware/auth.js'

const router = Router()

router.use(protect, restrictTo('admin'))

router.get('/orders', listOrders)
router.patch('/orders/:id/status', updateOrderStatus)
router.patch('/orders/:id/cancel', cancelOrderByAdmin)
router.patch('/orders/:id/payment', updatePaymentStatus)
router.get('/ingredients', getIngredients)
router.get('/ingredients/low-stock', getLowStockIngredients)
router.get('/ingredients/out-of-stock', getOutOfStockIngredients)
router.get('/ingredients/:id', getIngredientById)
router.post('/ingredients', postIngredient)
router.patch('/ingredients/:id/stock', patchIngredientStock)
router.patch('/ingredients/:id/threshold', patchIngredientThreshold)
router.patch('/ingredients/:id', patchIngredient)
router.delete('/ingredients/:id', removeIngredient)
router.get('/dashboard', dashboard)
router.get('/inventory/low-stock', getLowStock)
router.get('/inventory/out-of-stock', getOutOfStock)
router.get('/inventory', getInventory)
router.patch('/inventory/:id', patchInventory)

export default router
