import { Router } from 'express'
import { changePassword, getMe, getUser, listUsers, setUserStatus, updateMe } from '../controllers/userController.js'
import { protect, restrictTo } from '../middleware/auth.js'

const router = Router()

router.use(protect)

// Current user ("/me" routes must stay above "/:id")
router.route('/me').get(getMe).patch(updateMe)
router.patch('/me/password', changePassword)

// Admin only
router.get('/', restrictTo('admin'), listUsers)
router.get('/:id', restrictTo('admin'), getUser)
router.patch('/:id/status', restrictTo('admin'), setUserStatus)

export default router
