import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import mongoose from 'mongoose'
import { protect } from '../middleware/auth.js'
import {
  acceptAllSuggestions,
  listSuggestions,
  queueEnhancement,
  resolveSuggestion,
} from '../services/aiEnhancementService.js'

const router = Router()
router.use(protect)
const enhancementLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many enhancement attempts. Please wait a few minutes.' },
})

router.post('/enhance', enhancementLimiter, async (req, res) => {
  try {
    const result = await queueEnhancement(req.user._id)
    if (result.skipped) return res.json({ message: 'No new profile enhancements are available.', generated: 0 })
    res.json({ message: 'Profile enhancement suggestions are ready.', generated: result.generated })
  } catch (error) {
    if (error.status === 429) return res.status(429).json({ message: error.message })
    res.status(500).json({ message: 'Could not prepare profile enhancements. Please try again.' })
  }
})

router.get('/suggestions', async (req, res) => {
  try {
    const status = req.query.status || 'pending'
    if (!['pending', 'accepted', 'auto_applied', 'dismissed', 'reverted', 'applied'].includes(status)) {
      return res.status(400).json({ message: 'Invalid suggestion status' })
    }
    const statuses = status === 'applied' ? ['accepted', 'auto_applied'] : [status]
    const suggestions = []
    for (const value of statuses) suggestions.push(...await listSuggestions(req.user._id, value))
    res.json({ suggestions: suggestions.sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt)) })
  } catch {
    res.status(500).json({ message: 'Failed to load profile suggestions' })
  }
})

router.post('/suggestions/accept-all', async (req, res) => {
  try {
    if (req.body.suggestionIds !== undefined &&
      (!Array.isArray(req.body.suggestionIds) || req.body.suggestionIds.length > 100 ||
        req.body.suggestionIds.some((id) => !mongoose.isValidObjectId(id)))) {
      return res.status(400).json({ message: 'suggestionIds must be an array of IDs' })
    }
    const result = await acceptAllSuggestions(req.user._id, req.body.suggestionIds)
    res.json({ applied: result.applied.length, skipped: result.skipped })
  } catch {
    res.status(500).json({ message: 'Could not apply selected suggestions' })
  }
})

router.patch('/suggestions/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid suggestion ID' })
    if (!['accept', 'dismiss', 'revert'].includes(req.body.action)) {
      return res.status(400).json({ message: 'Action must be accept, dismiss, or revert' })
    }
    const result = await resolveSuggestion(req.user._id, req.params.id, req.body.action)
    if (result.error) return res.status(result.status).json({ message: result.error })
    res.json({ suggestion: result.suggestion })
  } catch (error) {
    if (error.message?.includes('changed') || error.message?.includes('edited')) {
      return res.status(409).json({ message: error.message })
    }
    console.warn(JSON.stringify({ userId: String(req.user._id), feature: 'profile_enhancement', status: 'action_failed', at: new Date().toISOString() }))
    res.status(500).json({ message: 'Could not update this suggestion' })
  }
})

export default router
