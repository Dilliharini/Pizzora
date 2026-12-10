import { Router } from 'express'
import healthRoutes from './healthRoutes.js'
import authRoutes from './authRoutes.js'
import usersRoutes from './usersRoutes.js'
import productsRoutes from './productsRoutes.js'
import categoriesRoutes from './categoriesRoutes.js'
import cartRoutes from './cartRoutes.js'
import ordersRoutes from './ordersRoutes.js'
import inventoryRoutes from './inventoryRoutes.js'
import adminRoutes from './adminRoutes.js'
import paymentsRoutes from './paymentsRoutes.js'

const router = Router()

router.use('/health', healthRoutes)

// Reserved API groups (empty until their phase)
router.use('/auth', authRoutes)
router.use('/users', usersRoutes)
router.use('/products', productsRoutes)
router.use('/categories', categoriesRoutes)
router.use('/cart', cartRoutes)
router.use('/orders', ordersRoutes)
router.use('/inventory', inventoryRoutes)
router.use('/admin', adminRoutes)
router.use('/payments', paymentsRoutes)

export default router
