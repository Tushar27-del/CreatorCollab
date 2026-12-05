import { Router } from 'express'
import { register, login, me, logout, changePassword } from '../controllers/authController.js'
import { protect } from '../middleware/auth.js'

const router = Router()
router.post('/register', register)
router.post('/login', login)
router.post('/logout', protect, logout)
router.post('/change-password', protect, changePassword)
router.get('/me', protect, me)
export default router
