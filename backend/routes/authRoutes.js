import { Router } from 'express'
import { adminLogin, forgotPassword, login, logout, me, register } from '../controllers/authController.js'
import { protect } from '../middleware/auth.js'
import { authLimiter } from '../middleware/rateLimiters.js'

const router = Router()

router.post('/register', authLimiter, register)
router.post('/login', authLimiter, login)
router.post('/admin/login', authLimiter, adminLogin)
router.post('/logout', logout)
router.post('/forgot-password', authLimiter, forgotPassword)
router.get('/me', protect, me)

export default router
