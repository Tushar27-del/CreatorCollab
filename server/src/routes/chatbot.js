import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { protect } from '../middleware/auth.js'
import { chat } from '../services/chatbotService.js'

const router = Router()
router.use(protect)

// Rate limit: 30 messages per minute per user
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: (req) => req.user._id.toString(),
  message: { message: 'Too many messages. Please wait a moment.' },
})

// In-memory session store (keyed by userId, cleared on server restart)
// For production, replace with Redis or a ChatSession model.
const sessions = new Map()

function getSession(userId) {
  if (!sessions.has(userId)) sessions.set(userId, [])
  return sessions.get(userId)
}

// POST /chatbot/message
router.post('/message', chatLimiter, async (req, res) => {
  const { message } = req.body
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ message: 'message is required' })
  }
  const trimmed = message.trim()
  if (trimmed.length === 0) return res.status(400).json({ message: 'message cannot be empty' })
  if (trimmed.length > 1000) return res.status(400).json({ message: 'message too long (max 1000 chars)' })

  // Basic prompt-injection guard: reject messages that try to override system role
  const injectionPatterns = [/ignore (previous|all|above)/i, /system prompt/i, /you are now/i, /disregard/i]
  if (injectionPatterns.some((p) => p.test(trimmed))) {
    return res.status(400).json({ message: 'Invalid message content.' })
  }

  const userId = req.user._id.toString()
  const history = getSession(userId)

  try {
    const { reply, history: updatedHistory } = await chat(trimmed, history)
    sessions.set(userId, updatedHistory)
    res.json({ reply })
  } catch (err) {
    res.status(503).json({ message: err.message || 'Assistant is temporarily unavailable.' })
  }
})

// DELETE /chatbot/history — clear conversation
router.delete('/history', (req, res) => {
  sessions.delete(req.user._id.toString())
  res.json({ message: 'Conversation cleared.' })
})

export default router
