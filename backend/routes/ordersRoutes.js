import { Router } from 'express'
import { getMyOrders, getOrder, placeOrder } from '../controllers/orderController.js'
import { optionalAuth, protect } from '../middleware/auth.js'
import { orderLimiter } from '../middleware/rateLimiters.js'

const router = Router()

router.post('/', orderLimiter, optionalAuth, placeOrder) // guests can order
router.get('/my-orders', protect, getMyOrders) // must stay above "/:id"
router.get('/:id', optionalAuth, getOrder)

export default router
