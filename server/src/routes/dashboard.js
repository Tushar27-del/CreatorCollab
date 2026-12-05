import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { summary, recommended, upcomingTasks, notificationCount, unreadMessageCount, growth } from '../controllers/dashboardController.js'

const router = Router()
router.use(protect)
router.get('/summary', summary)
router.get('/recommended-projects', recommended)
router.get('/upcoming-tasks', upcomingTasks)
router.get('/notification-count', notificationCount)
router.get('/unread-message-count', unreadMessageCount)
router.get('/growth', growth)
export default router
