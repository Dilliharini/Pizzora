import { Router } from 'express'
import {
  createProduct,
  deleteProduct,
  getBuilderOptions,
  getProduct,
  listProducts,
  updateProduct,
} from '../controllers/productController.js'
import { optionalAuth, protect, restrictTo } from '../middleware/auth.js'

const router = Router()

router.get('/', optionalAuth, listProducts)
router.get('/builder-options', getBuilderOptions) // must stay above "/:id"
router.get('/:id', optionalAuth, getProduct)

router.post('/', protect, restrictTo('admin'), createProduct)
router.patch('/:id', protect, restrictTo('admin'), updateProduct)
router.delete('/:id', protect, restrictTo('admin'), deleteProduct)

export default router
