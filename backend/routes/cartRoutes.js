import { Router } from 'express'
import { clearCart, getCart, quote, saveCart } from '../controllers/cartController.js'
import { protect } from '../middleware/auth.js'

const router = Router()

router.post('/quote', quote) // public: prices a set of items without saving anything

router.use(protect)
router.route('/').get(getCart).put(saveCart).delete(clearCart)

export default router
