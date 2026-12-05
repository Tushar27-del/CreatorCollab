import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { searchSkills, validateSkill, expandToAliases } from '../services/skillService.js'

const router = Router()

// GET /skills?q= — search skill suggestions (public, used by autocomplete)
router.get('/', protect, (req, res) => {
  const { q = '', limit = 10 } = req.query
  const results = searchSkills(q, Number(limit))
  res.json({ skills: results })
})

// GET /skills/aliases?skill= — resolve aliases for a skill
router.get('/aliases', protect, (req, res) => {
  const { skill } = req.query
  if (!skill) return res.status(400).json({ message: 'skill query param required' })
  res.json({ aliases: expandToAliases(skill) })
})

// POST /skills/validate — validate a skill string before adding
router.post('/validate', protect, (req, res) => {
  const { skill } = req.body
  const result = validateSkill(skill)
  if (!result.ok) return res.status(400).json({ message: result.error })
  res.json({ canonical: result.canonical, display: result.display })
})

export default router
