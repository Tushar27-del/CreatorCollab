import User from '../models/User.js'

export async function requireAdmin(req, res, next) {
  try {
    const admin = await User.findOne({
      _id: req.user?._id,
      status: 'active',
      $or: [
        { accessRole: 'admin' },
        { accessRole: { $exists: false }, isAdmin: true },
      ],
    }).select('_id')
    if (!admin) return res.status(403).json({ message: 'Admin access required' })
    next()
  } catch {
    res.status(500).json({ message: 'Could not verify admin access' })
  }
}
