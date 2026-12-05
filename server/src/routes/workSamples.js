import mongoose from 'mongoose'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { deleteFromCloudinary, uploadToCloudinary } from '../config/cloudinary.js'
import { protect } from '../middleware/auth.js'
import { uploadWorkSampleFile } from '../middleware/upload.js'
import User from '../models/User.js'
import WorkSample from '../models/WorkSample.js'
import { deleteLocalWorkSample, saveWorkSampleLocally } from '../services/localWorkSampleStorage.js'
import {
  getWorkSampleFileLimit,
  validateExternalSampleUrl,
  validateWorkSampleFields,
  validateWorkSampleFile,
} from '../services/workSampleValidation.js'

const router = Router()
const sampleUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
})

function parseSampleUpload(req, res, next) {
  uploadWorkSampleFile(req, res, next)
}

function toResponseSample(sample) {
  const result = sample.toObject()
  delete result.owner
  delete result.storageId
  delete result.storageResourceType
  delete result.slot
  return result
}

async function storeSampleFile(file) {
  const resourceType = file.mimetype.startsWith('video/')
    ? 'video'
    : file.mimetype.startsWith('image/')
      ? 'image'
      : 'raw'
  try {
    const result = await uploadToCloudinary(file.buffer, 'creatorcollab/work-samples', {
      resource_type: resourceType,
    })
    return {
      fileUrl: result.secure_url,
      thumbnailUrl: result.thumbnail_url || '',
      storageId: result.public_id,
      storageResourceType: resourceType,
    }
  } catch (error) {
    if (error.code !== 'CLOUDINARY_NOT_CONFIGURED') throw error
    const result = await saveWorkSampleLocally(file.buffer, file.mimetype)
    return {
      fileUrl: result.url,
      thumbnailUrl: '',
      storageId: result.publicId,
      storageResourceType: '',
    }
  }
}

async function removeStoredFile(sample) {
  if (!sample.storageId) return
  if (sample.storageId.startsWith('local:')) {
    await deleteLocalWorkSample(sample.storageId)
    return
  }
  await deleteFromCloudinary(sample.storageId, sample.storageResourceType)
}

async function createInFreeSlot(sampleData) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const existing = await WorkSample.find({ owner: sampleData.owner }).select('slot').lean()
    const occupied = new Set(existing.map(({ slot }) => slot))
    const slot = Array.from({ length: 10 }, (_, index) => index).find((candidate) => !occupied.has(candidate))
    if (slot === undefined) return null
    try {
      return await WorkSample.create({ ...sampleData, slot })
    } catch (error) {
      if (error.code !== 11000) throw error
    }
  }
  return null
}

router.get('/me/samples', protect, async (req, res) => {
  try {
    const samples = await WorkSample.find({ owner: req.user._id })
      .select('title description taskType sampleType toolsUsed fileUrl thumbnailUrl originalFileName mimeType size isPublic createdAt')
      .sort({ createdAt: -1 })
      .lean()
    res.json({ samples })
  } catch (error) {
    console.error('Failed to load own work samples:', error.message)
    res.status(500).json({ message: 'Failed to load work samples' })
  }
})

router.get('/:id/samples', async (req, res) => {
  try {
    const user = mongoose.isValidObjectId(req.params.id)
      ? await User.findById(req.params.id).select('_id profileVisibility status').lean()
      : await User.findOne({ username: req.params.id }).select('_id profileVisibility status').lean()
    if (!user || user.profileVisibility !== 'public' || user.status !== 'active') {
      return res.status(404).json({ message: 'Creator not found' })
    }
    const samples = await WorkSample.find({ owner: user._id, isPublic: true })
      .select('title description taskType sampleType toolsUsed fileUrl thumbnailUrl originalFileName mimeType size createdAt')
      .sort({ createdAt: -1 })
      .lean()
    res.json({ samples })
  } catch (error) {
    console.error('Failed to load public work samples:', error.message)
    res.status(500).json({ message: 'Failed to load work samples' })
  }
})

router.post('/me/samples', protect, sampleUploadLimiter, parseSampleUpload, async (req, res) => {
  let storedFile
  try {
    let fields
    try {
      fields = validateWorkSampleFields(req.body)
    } catch (error) {
      return res.status(400).json({ message: error.message })
    }
    if (req.query.type !== undefined && req.query.type !== fields.sampleType) {
      return res.status(400).json({ message: 'Sample type does not match the upload type' })
    }

    let fileUrl
    let thumbnailUrl = ''
    let storageId = ''
    let storageResourceType = ''
    let originalFileName = ''
    let mimeType = ''
    let size = 0

    if (fields.sampleType === 'link') {
      if (req.file) return res.status(400).json({ message: 'External links cannot include an uploaded file' })
      try {
        fileUrl = validateExternalSampleUrl(req.body.url)
      } catch (error) {
        return res.status(400).json({ message: error.message })
      }
    } else {
      try {
        validateWorkSampleFile(fields.sampleType, req.file)
      } catch (error) {
        const status = req.file && req.file.size > getWorkSampleFileLimit(fields.sampleType) ? 413 : 400
        return res.status(status).json({ message: error.message })
      }
      if (await WorkSample.countDocuments({ owner: req.user._id }) >= 10) {
        return res.status(409).json({ message: 'You can have up to 10 work samples' })
      }
      storedFile = await storeSampleFile(req.file)
      fileUrl = storedFile.fileUrl
      thumbnailUrl = storedFile.thumbnailUrl
      storageId = storedFile.storageId
      storageResourceType = storedFile.storageResourceType
      originalFileName = req.file.originalname.split(/[\\/]/).pop().slice(0, 255)
      mimeType = req.file.mimetype
      size = req.file.size
    }

    if (fields.sampleType === 'link' && await WorkSample.countDocuments({ owner: req.user._id }) >= 10) {
      return res.status(409).json({ message: 'You can have up to 10 work samples' })
    }

    const sample = await createInFreeSlot({
      owner: req.user._id,
      ...fields,
      fileUrl,
      thumbnailUrl,
      originalFileName,
      mimeType,
      size,
      storageId,
      storageResourceType,
    })
    if (!sample) {
      await removeStoredFile({ storageId, storageResourceType })
      return res.status(409).json({ message: 'You can have up to 10 work samples' })
    }
    res.status(201).json({ sample: toResponseSample(sample) })
  } catch (error) {
    if (storedFile) {
      try {
        await removeStoredFile({ storageId: storedFile.storageId, storageResourceType: storedFile.storageResourceType })
      } catch (cleanupError) {
        console.error('Work sample cleanup failed:', cleanupError.message)
      }
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ message: error.message })
    }
    console.error('Work sample upload failed:', error.message)
    res.status(500).json({ message: 'Work sample upload failed' })
  }
})

router.patch('/me/samples/:sampleId', protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.sampleId)) return res.status(400).json({ message: 'Invalid sample ID' })
    const sample = await WorkSample.findById(req.params.sampleId)
    if (!sample) return res.status(404).json({ message: 'Work sample not found' })
    if (!sample.owner.equals(req.user._id)) return res.status(403).json({ message: 'Forbidden' })

    if (req.body.title !== undefined) {
      if (typeof req.body.title !== 'string' || !req.body.title.trim() || req.body.title.trim().length > 100) {
        return res.status(400).json({ message: 'Title is required and must be 100 characters or fewer' })
      }
      sample.title = req.body.title.trim()
    }
    if (req.body.description !== undefined) {
      if (typeof req.body.description !== 'string' || req.body.description.trim().length > 1000) {
        return res.status(400).json({ message: 'Description must be 1000 characters or fewer' })
      }
      sample.description = req.body.description.trim()
    }
    if (req.body.toolsUsed !== undefined) {
      if (typeof req.body.toolsUsed !== 'string' || req.body.toolsUsed.trim().length > 200) {
        return res.status(400).json({ message: 'Tools used must be 200 characters or fewer' })
      }
      sample.toolsUsed = req.body.toolsUsed.trim()
    }
    if (req.body.workType !== undefined || req.body.taskType !== undefined) {
      const workType = req.body.workType ?? req.body.taskType
      if (typeof workType !== 'string' || !workType.trim() || workType.trim().length > 60) {
        return res.status(400).json({ message: 'Work type is required and must be 60 characters or fewer' })
      }
      sample.taskType = workType.trim()
    }
    await sample.save()
    res.json({ sample: toResponseSample(sample) })
  } catch (error) {
    console.error('Failed to update work sample:', error.message)
    res.status(500).json({ message: 'Failed to update work sample' })
  }
})

router.delete('/me/samples/:sampleId', protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.sampleId)) return res.status(400).json({ message: 'Invalid sample ID' })
    const sample = await WorkSample.findById(req.params.sampleId)
    if (!sample) return res.status(404).json({ message: 'Work sample not found' })
    if (!sample.owner.equals(req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    await removeStoredFile(sample)
    await sample.deleteOne()
    res.json({ message: 'Work sample deleted' })
  } catch (error) {
    console.error('Failed to delete work sample:', error.message)
    res.status(500).json({ message: 'Delete failed' })
  }
})

export default router
