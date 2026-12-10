import { Router } from 'express'
import {
  createCategory,
  deleteCategory,
  getCategory,
  listCategories,
  updateCategory,
} from '../controllers/categoryController.js'
import { optionalAuth, protect, restrictTo } from '../middleware/auth.js'

const router = Router()

router.get('/', optionalAuth, listCategories)
router.get('/:id', optionalAuth, getCategory)

router.post('/', protect, restrictTo('admin'), createCategory)
router.patch('/:id', protect, restrictTo('admin'), updateCategory)
router.delete('/:id', protect, restrictTo('admin'), deleteCategory)

export default router
