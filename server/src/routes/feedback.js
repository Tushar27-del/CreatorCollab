import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { Feedback, PortfolioItem } from '../models/index.js'
import Project from '../models/Project.js'
import { scheduleEnhancement } from '../services/aiEnhancementService.js'

// ─── Feedback (project-scoped) ────────────────────────────────────────────────
const feedbackRouter = Router()
feedbackRouter.use(protect)

feedbackRouter.post('/:projectId/feedback', async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    if (project.status !== 'completed') return res.status(400).json({ message: 'Project must be completed' })

    const isMember = project.members.some((m) => m.user.equals(req.user._id)) || project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Not a member' })

    const { rating, comment, recipientId } = req.body
    if (!rating || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be 1–5' })
    if (!recipientId) return res.status(400).json({ message: 'Recipient required' })
    if (recipientId === req.user._id.toString()) return res.status(400).json({ message: 'Cannot rate yourself' })

    const isRecipientMember = project.members.some((m) => m.user.equals(recipientId)) || project.owner.equals(recipientId)
    if (!isRecipientMember) return res.status(400).json({ message: 'Recipient is not a project member' })

    const feedback = await Feedback.create({
      project: project._id, author: req.user._id, recipient: recipientId,
      rating, comment: comment || '',
    })
    res.status(201).json({ feedback })
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'You have already reviewed this person for this project' })
    res.status(500).json({ message: 'Failed to submit feedback' })
  }
})

feedbackRouter.get('/:projectId/feedback', async (req, res) => {
  try {
    const feedback = await Feedback.find({ project: req.params.projectId, isHidden: { $ne: true } })
      .populate('author', 'displayName username avatarUrl')
      .populate('recipient', 'displayName username avatarUrl')
    res.json({ feedback })
  } catch {
    res.status(500).json({ message: 'Failed to load feedback' })
  }
})

// ─── User feedback (standalone) ───────────────────────────────────────────────
const userFeedbackRouter = Router()
userFeedbackRouter.use(protect)

// GET /feedback/received — all feedback received by current user
userFeedbackRouter.get('/received', async (req, res) => {
  try {
    const feedback = await Feedback.find({ recipient: req.user._id, isHidden: { $ne: true } })
      .populate('author', 'displayName username avatarUrl')
      .populate('project', 'title')
      .sort({ createdAt: -1 })
    res.json({ feedback })
  } catch {
    res.status(500).json({ message: 'Failed to load feedback' })
  }
})

// ─── Portfolio ────────────────────────────────────────────────────────────────
const portfolioRouter = Router()
portfolioRouter.use(protect)

portfolioRouter.get('/', async (req, res) => {
  try {
    const items = await PortfolioItem.find({ owner: req.user._id }).populate('project', 'title')
    res.json({ items })
  } catch {
    res.status(500).json({ message: 'Failed to load portfolio' })
  }
})

portfolioRouter.post('/', async (req, res) => {
  try {
    const { title, description, roleOrContribution, summary, tags, project, externalUrl, visibility } = req.body
    if (!title) return res.status(400).json({ message: 'Title required' })
    if (tags !== undefined && (!Array.isArray(tags) || tags.length > 6 ||
      tags.some((tag) => typeof tag !== 'string' || tag.trim().length > 80))) {
      return res.status(400).json({ message: 'Tags must be up to 6 text labels of 80 characters or fewer' })
    }
    const aiFieldEditedAt = Object.fromEntries(
      ['description', 'roleOrContribution', 'summary', 'tags']
        .filter((field) => req.body[field] !== undefined)
        .map((field) => [field, new Date()]),
    )
    const item = await PortfolioItem.create({
      owner: req.user._id,
      title,
      description,
      roleOrContribution,
      summary,
      tags,
      project,
      externalUrl,
      visibility,
      aiFieldEditedAt,
    })
    scheduleEnhancement(req.user._id)
    res.status(201).json({ item })
  } catch {
    res.status(500).json({ message: 'Failed to create portfolio item' })
  }
})

portfolioRouter.patch('/:id', async (req, res) => {
  try {
    const item = await PortfolioItem.findOne({ _id: req.params.id, owner: req.user._id })
    if (!item) return res.status(404).json({ message: 'Not found' })
    const allowed = ['title', 'description', 'roleOrContribution', 'summary', 'tags', 'externalUrl', 'visibility', 'mediaUrls']
    if (req.body.tags !== undefined && (!Array.isArray(req.body.tags) || req.body.tags.length > 6 ||
      req.body.tags.some((tag) => typeof tag !== 'string' || tag.trim().length > 80))) {
      return res.status(400).json({ message: 'Tags must be up to 6 text labels of 80 characters or fewer' })
    }
    const changedFields = []
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) {
        if (JSON.stringify(item[key]) !== JSON.stringify(req.body[key])) changedFields.push(key)
        item[key] = req.body[key]
      }
    })
    for (const field of changedFields) {
      item.aiFieldEditedAt.set(field, new Date())
      item.aiAssistedFields = item.aiAssistedFields.filter((assistedField) => assistedField !== field)
    }
    await item.save()
    if (changedFields.length) scheduleEnhancement(req.user._id)
    res.json({ item })
  } catch {
    res.status(500).json({ message: 'Update failed' })
  }
})

portfolioRouter.delete('/:id', async (req, res) => {
  try {
    const item = await PortfolioItem.findOneAndDelete({ _id: req.params.id, owner: req.user._id })
    if (!item) return res.status(404).json({ message: 'Not found' })
    res.json({ message: 'Deleted' })
  } catch {
    res.status(500).json({ message: 'Delete failed' })
  }
})

export { feedbackRouter, portfolioRouter, userFeedbackRouter }
