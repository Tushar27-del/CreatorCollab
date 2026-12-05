import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import User from '../models/User.js'
import { PortfolioItem } from '../models/index.js'
import { scheduleEnhancement } from '../services/aiEnhancementService.js'
import rateLimit from 'express-rate-limit'
import WorkSample from '../models/WorkSample.js'
import { buildCreatorSearchFilter, parseSearchPagination } from '../services/creatorSearch.js'
import { normalizeTaskCharges } from '../services/profileValidation.js'

const router = Router()
const aiSettingsLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
})

// GET /users?q=&skills=&experience=&minCharge=&maxCharge=&task= — search creators
router.get('/', protect, async (req, res) => {
  try {
    const filter = buildCreatorSearchFilter(req.query)
    const { page, limit } = parseSearchPagination(req.query.page, req.query.limit)

    const users = await User.find(filter)
      .select('-passwordHash -email -loginHistory -failedAttempts -deletedAt -status -accessRole -isAdmin -mustChangePassword -passwordChangedAt -lastLoginAt -lastLogoutAt -aiEnhanceMode -aiFieldEditedAt -aiAssistedFields')
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
    const sampleOwners = users.map(({ _id }) => _id)
    const samples = sampleOwners.length
      ? await WorkSample.find({ owner: { $in: sampleOwners }, isPublic: true })
        .select('owner title description taskType sampleType fileUrl thumbnailUrl')
        .sort({ createdAt: -1 })
        .lean()
      : []
    const samplesByOwner = new Map()
    for (const sample of samples) {
      const ownerId = String(sample.owner)
      if (!samplesByOwner.has(ownerId)) samplesByOwner.set(ownerId, [])
      samplesByOwner.get(ownerId).push(sample)
    }
    res.json({
      users: users.map((creator) => ({
        ...creator,
        taskCharges: creator.taskCharges || [],
        workSamples: samplesByOwner.get(String(creator._id)) || [],
      })),
    })
  } catch (err) {
    if (err.name === 'CreatorSearchValidationError') {
      return res.status(400).json({ message: err.message })
    }
    res.status(500).json({ message: 'Search failed' })
  }
})

// GET /users/me — own profile
router.get('/me', protect, (req, res) => res.json({ user: req.user }))

// PATCH /users/me — update own profile
router.patch('/me', protect, async (req, res) => {
  try {
    const allowed = ['displayName', 'bio', 'headline', 'skills', 'interests', 'experienceLevel', 'portfolioLinks', 'profileVisibility', 'avatarUrl', 'openToWork', 'hiring']
    if (req.body.taskCharges !== undefined) allowed.push('taskCharges')
    const updates = {}
    allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k] })
    if (updates.taskCharges !== undefined) updates.taskCharges = normalizeTaskCharges(updates.taskCharges)
    const user = await User.findById(req.user._id)
    if (!user) return res.status(404).json({ message: 'User not found' })
    const changedProfileFields = []
    for (const [field, value] of Object.entries(updates)) {
      if (JSON.stringify(user[field]) !== JSON.stringify(value)) changedProfileFields.push(field)
      user[field] = value
    }
    for (const field of changedProfileFields) {
      user.aiFieldEditedAt.set(field, new Date())
      user.aiAssistedFields = user.aiAssistedFields.filter((assistedField) => assistedField !== field)
    }
    await user.save()
    if (changedProfileFields.some((field) => field !== 'taskCharges')) scheduleEnhancement(user._id)
    const sanitizedUser = user.toObject()
    delete sanitizedUser.passwordHash
    delete sanitizedUser.email
    res.json({ user: sanitizedUser })
  } catch (err) {
    if (err instanceof Error && ['ValidationError', 'ProfileValidationError'].includes(err.name)) {
      return res.status(400).json({ message: err.message })
    }
    res.status(500).json({ message: 'Update failed' })
  }
})

router.patch('/me/ai-settings', protect, aiSettingsLimiter, async (req, res) => {
  try {
    const { aiEnhanceMode } = req.body
    if (!['suggest', 'auto_apply', 'off'].includes(aiEnhanceMode)) {
      return res.status(400).json({ message: 'Choose suggest, auto_apply, or off' })
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { aiEnhanceMode },
      { new: true, runValidators: true },
    ).select('-passwordHash')
    res.json({ aiEnhanceMode: user.aiEnhanceMode })
  } catch {
    res.status(500).json({ message: 'Could not update AI enhancement settings' })
  }
})

// GET /users/:username — public profile
router.get('/:username', async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username, profileVisibility: 'public', status: 'active' })
      .select('-passwordHash -email -loginHistory -failedAttempts -deletedAt -status -accessRole -isAdmin -mustChangePassword -passwordChangedAt -lastLoginAt -lastLogoutAt -aiEnhanceMode -aiFieldEditedAt -aiAssistedFields')
    if (!user) return res.status(404).json({ message: 'Creator not found' })
    const portfolioItems = await PortfolioItem.find({ owner: user._id, visibility: 'public' })
      .select('title description roleOrContribution summary tags externalUrl mediaUrls')
      .lean()
    res.json({ user, portfolioItems })
  } catch {
    res.status(500).json({ message: 'Failed to load profile' })
  }
})

export default router
