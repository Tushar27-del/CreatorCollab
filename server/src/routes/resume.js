import { Router } from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { protect } from '../middleware/auth.js'
import User from '../models/User.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Store uploads in project root uploads/resumes folder (same level as server/)
const UPLOAD_DIR = path.resolve(__dirname, '../../../uploads/resumes')
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true })

const router = Router()
router.use(protect)

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, `resume_${req.user._id}_${Date.now()}${ext}`)
  },
})

const ALLOWED_EXTS = ['.pdf', '.doc', '.docx']
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    if (!ALLOWED_EXTS.includes(ext)) return cb(new Error('Only PDF, DOC, and DOCX files are allowed'))
    cb(null, true)
  },
})

// POST /resume — upload or replace
router.post('/', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' })

    // Delete old file if exists
    const existing = await User.findById(req.user._id).select('resumeUrl').lean()
    if (existing?.resumeUrl) {
      const oldFilename = existing.resumeUrl.split('/').pop()
      const oldPath = path.join(UPLOAD_DIR, oldFilename)
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath)
    }

    const resumeUrl = `/api/v1/resume/file/${req.file.filename}`
    await User.findByIdAndUpdate(req.user._id, {
      resumeUrl,
      resumeOriginalName: req.file.originalname,
    })

    res.json({ resumeUrl, originalName: req.file.originalname })
  } catch (err) {
    res.status(400).json({ message: err.message || 'Upload failed' })
  }
})

// GET /resume/file/:filename — serve file (owner or admin only)
router.get('/file/:filename', async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('accessRole isAdmin').lean()
    const expectedPrefix = `resume_${req.user._id}_`
    if (user?.accessRole !== 'admin' && !user?.isAdmin && !req.params.filename.startsWith(expectedPrefix)) {
      return res.status(403).json({ message: 'Access denied' })
    }
    const filePath = path.join(UPLOAD_DIR, req.params.filename)
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' })
    res.sendFile(filePath)
  } catch {
    res.status(500).json({ message: 'Failed to serve file' })
  }
})

// DELETE /resume
router.delete('/', async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('resumeUrl').lean()
    if (!user?.resumeUrl) return res.status(404).json({ message: 'No resume found' })

    const filename = user.resumeUrl.split('/').pop()
    const filePath = path.join(UPLOAD_DIR, filename)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)

    await User.findByIdAndUpdate(req.user._id, { resumeUrl: null, resumeOriginalName: null })
    res.json({ message: 'Resume deleted' })
  } catch {
    res.status(500).json({ message: 'Delete failed' })
  }
})

export default router
