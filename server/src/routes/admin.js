import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import User from '../models/User.js'
import { LoginEvent } from '../models/index.js'

const router = Router()

router.use(protect, requireAdmin)

// GET /admin/users — all registered users (no passwords)
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 50, q } = req.query
    const filter = q ? { $or: [{ displayName: { $regex: q, $options: 'i' } }, { email: { $regex: q, $options: 'i' } }] } : {}
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash -loginHistory -failedAttempts')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit))
        .lean(),
      User.countDocuments(filter),
    ])
    res.json({ users, total, page: Number(page), pages: Math.ceil(total / limit) })
  } catch {
    res.status(500).json({ message: 'Failed to load users' })
  }
})

// GET /admin/users/:id/login-history
router.get('/users/:id/login-history', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('displayName email').lean()
    if (!user) return res.status(404).json({ message: 'User not found' })
    const events = await LoginEvent.find({ user: user._id }).sort({ at: -1 }).limit(50).lean()
    const history = events.map((event) => ({
      date: event.at,
      ip: event.ipTruncated,
      status: event.type === 'login' ? 'success' : event.type === 'failed_login' ? 'failed' : event.type,
    }))
    res.json({ displayName: user.displayName, email: user.email, history })
  } catch {
    res.status(500).json({ message: 'Failed to load login history' })
  }
})

// GET /admin/stats — platform-wide stats
router.get('/stats', async (req, res) => {
  try {
    const total = await User.countDocuments()
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const newToday = await User.countDocuments({ createdAt: { $gte: today } })
    const recentLogins = await LoginEvent.find({ type: 'login', at: { $gte: today } })
      .sort({ at: -1 })
      .limit(20)
      .populate('user', 'displayName email')
      .lean()
    res.json({ totalUsers: total, newToday, recentLogins })
  } catch {
    res.status(500).json({ message: 'Failed to load stats' })
  }
})

export default router
