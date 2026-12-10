import { Router } from 'express'
import {
  createPaymentOrder,
  getPaymentConfig,
  markPaymentFailed,
  verifyPayment,
} from '../controllers/paymentController.js'
import { optionalAuth } from '../middleware/auth.js'
import { orderLimiter } from '../middleware/rateLimiters.js'

const router = Router()

router.get('/config', getPaymentConfig)
router.post('/create-order', orderLimiter, optionalAuth, createPaymentOrder)
router.post('/verify', verifyPayment)
router.post('/failure', markPaymentFailed)

export default router
