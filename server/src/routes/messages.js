import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { Message } from '../models/index.js'
import Project from '../models/Project.js'

const router = Router()
router.use(protect)

// GET /projects/:id/messages — load paginated chat history
router.get('/:projectId/messages', async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember = project.members.some((m) => m.user.equals(req.user._id)) || project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Not a member' })

    const { before, limit = 50 } = req.query
    const query = { project: project._id }
    if (before) query._id = { $lt: before }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .populate('sender', 'displayName username avatarUrl')
      .lean()

    res.json({ messages: messages.reverse() })
  } catch {
    res.status(500).json({ message: 'Failed to load messages' })
  }
})

// POST /projects/:id/messages — REST fallback (Socket.IO is primary)
router.post('/:projectId/messages', async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember = project.members.some((m) => m.user.equals(req.user._id)) || project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Not a member' })
    if (!req.body.content?.trim()) return res.status(400).json({ message: 'Content required' })

    const message = await Message.create({
      project: project._id,
      sender: req.user._id,
      content: req.body.content.trim(),
    })
    await message.populate('sender', 'displayName username avatarUrl')
    res.status(201).json({ message })
  } catch {
    res.status(500).json({ message: 'Failed to send message' })
  }
})

export default router
