import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { getRecommendations } from '../services/recommendationService.js'

const router = Router()
router.use(protect)

// GET /recommendations/project/:projectId — get recommended collaborators for a project
router.get('/project/:projectId', async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 20)
    const results = await getRecommendations(req.params.projectId, req.user._id, limit)
    res.json({ recommendations: results })
  } catch (err) {
    if (err.message === 'Project not found') return res.status(404).json({ message: err.message })
    res.status(500).json({ message: 'Failed to load recommendations' })
  }
})

export default router
