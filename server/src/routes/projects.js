import mongoose from 'mongoose'
import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import Project from '../models/Project.js'
import { CollaborationRequest } from '../models/index.js'
import User from '../models/User.js'
import WorkAgreement from '../models/WorkAgreement.js'
import Deliverable from '../models/Deliverable.js'
import { Video } from '../models/index.js'
import rateLimit from 'express-rate-limit'
import { uploadDeliverableFiles } from '../middleware/upload.js'
import { uploadToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js'
import { deleteLocalWorkSample, saveWorkSampleLocally } from '../services/localWorkSampleStorage.js'
import { getWorkSampleFileLimit, validateExternalSampleUrl, validateWorkSampleFile } from '../services/workSampleValidation.js'
import { createNotification } from '../utils/createNotification.js'
import { getWorkAgreementTotals, parseWorkPrice } from '../utils/workAgreement.js'
import { isProjectOwner } from '../utils/projectOwnership.js'

const router = Router()
router.use(protect)

function isProjectMember(project, userId) {
  return project.owner.equals(userId) || project.members.some((member) => member.user.equals(userId))
}

function isCurrentProjectMember(project, userId) {
  return project.members.some((member) => member.user.equals(userId))
}

function isBudgetEditable(project, res) {
  if (['archived', 'completed'].includes(project.status)) {
    res.status(400).json({ message: 'Budget cannot be changed on completed or archived projects' })
    return false
  }
  return true
}

function hasValidBudgetIds(req, res, ...fields) {
  if (fields.some((field) => !mongoose.isValidObjectId(req.params[field]))) {
    res.status(400).json({ message: 'Invalid project or member ID' })
    return false
  }
  return true
}

const deliverableUploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
})
const deliverableTypes = ['video', 'document', 'image', 'audio', 'link']
const workTypes = ['Video Editing', 'Script Writing', 'Thumbnail Design', 'UI/UX Design', 'Voiceover', 'Animation', 'Other']

function parseDeliverableFiles(req, res, next) {
  uploadDeliverableFiles(req, res, (error) => {
    if (!error) return next()
    res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: error.message || 'Invalid deliverable upload' })
  })
}

function safeFileName(file) {
  return file.originalname.split(/[\\/]/).pop().slice(0, 255)
}

async function storeDeliverableFile(file) {
  const resourceType = file.mimetype.startsWith('video/') ? 'video'
    : file.mimetype.startsWith('image/') ? 'image'
      : file.mimetype.startsWith('audio/') ? 'video' : 'raw'
  try {
    const result = await uploadToCloudinary(file.buffer, 'creatorcollab/deliverables', { resource_type: resourceType })
    return { url: result.secure_url, thumbnailUrl: result.thumbnail_url || '', storageId: result.public_id, storageResourceType: resourceType }
  } catch (error) {
    if (error.code !== 'CLOUDINARY_NOT_CONFIGURED') throw error
    const result = await saveWorkSampleLocally(file.buffer, file.mimetype)
    return { url: result.url, thumbnailUrl: '', storageId: result.publicId, storageResourceType: '' }
  }
}

async function removeDeliverableFiles(storageIds = [], resourceTypes = []) {
  for (const [index, storageId] of storageIds.entries()) {
    if (storageId.startsWith('local:')) await deleteLocalWorkSample(storageId)
    else await deleteFromCloudinary(storageId, resourceTypes[index] || 'raw')
  }
}

function emitDeliverable(req, projectId, deliverable, action) {
  req.app.get('io')?.to(String(projectId)).emit('deliverable:updated', { action, deliverable })
}

async function getDeliverableProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid project ID' })
    return null
  }
  const project = await Project.findById(req.params.id)
  if (!project) {
    res.status(404).json({ message: 'Project not found' })
    return null
  }
  if (!isProjectMember(project, req.user._id)) {
    res.status(403).json({ message: 'Forbidden' })
    return null
  }
  return project
}

router.get('/:id/deliverables', async (req, res) => {
  try {
    const project = await getDeliverableProject(req, res)
    if (!project) return
    const [deliverables, oldVideos] = await Promise.all([
      Deliverable.find({ project: project._id }).populate('submittedBy', 'displayName username avatarUrl').sort({ createdAt: -1 }).lean(),
      Video.find({ project: project._id }).populate('uploader', 'displayName username avatarUrl').sort({ createdAt: -1 }).lean(),
    ])
    const legacy = oldVideos.map((video) => ({
      _id: video._id,
      project: video.project,
      submittedBy: video.uploader,
      type: 'video',
      workType: video.workType || 'Video Editing',
      title: video.title || 'Untitled video',
      description: video.description || '',
      fileUrl: video.videoUrl,
      fileUrls: [video.videoUrl],
      thumbnailUrl: video.thumbnailUrl || '',
      originalFileName: '',
      mimeType: video.mimeType || 'video/mp4',
      size: video.fileSize || 0,
      status: video.status || 'submitted',
      ownerFeedback: video.ownerFeedback || '',
      createdAt: video.createdAt,
      legacyVideo: true,
    }))
    res.json({ deliverables: [...deliverables, ...legacy].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) })
  } catch (error) {
    console.error('Failed to load deliverables:', error.message)
    res.status(500).json({ message: 'Failed to load deliverables' })
  }
})

router.post('/:id/deliverables', deliverableUploadLimiter, parseDeliverableFiles, async (req, res) => {
  const stored = []
  let persisted = false
  try {
    const project = await getDeliverableProject(req, res)
    if (!project) return
    const { type, workType, description = '' } = req.body
    const files = req.files || []
    if (!deliverableTypes.includes(type)) return res.status(400).json({ message: 'Choose a supported deliverable type' })
    if (files.length && req.query.type !== type) return res.status(400).json({ message: 'Deliverable type does not match the upload type' })
    if (!workTypes.includes(workType)) return res.status(400).json({ message: 'Choose a valid work type' })
    if (typeof description !== 'string' || description.trim().length > 1000) return res.status(400).json({ message: 'Description must be 1000 characters or fewer' })
    const title = typeof req.body.title === 'string' && req.body.title.trim()
      ? req.body.title.trim()
      : (files[0] ? safeFileName(files[0]) : 'Shared link')
    if (title.length > 100) return res.status(400).json({ message: 'Title must be 100 characters or fewer' })
    if (type === 'link') {
      if (files.length) return res.status(400).json({ message: 'Links cannot include uploaded files' })
      if (files.length || !req.body.linkUrl) return res.status(400).json({ message: 'Enter a valid HTTP or HTTPS link' })
      try { req.body.linkUrl = validateExternalSampleUrl(req.body.linkUrl) } catch (error) { return res.status(400).json({ message: error.message }) }
    } else {
      if (!files.length) return res.status(400).json({ message: 'Choose a file to upload' })
      if (type !== 'image' && files.length !== 1) return res.status(400).json({ message: 'Choose one file for this work type' })
      const fileType = type === 'document' ? 'document' : type
      for (const file of files) {
        try { validateWorkSampleFile(fileType, file) } catch (error) {
          const tooLarge = file.size > (getWorkSampleFileLimit(fileType) || 0)
          return res.status(tooLarge ? 413 : 400).json({ message: error.message })
        }
      }
    }

    for (const file of files) stored.push({ ...await storeDeliverableFile(file), file })
    const deliverable = await Deliverable.create({
      project: project._id,
      submittedBy: req.user._id,
      type,
      workType,
      title,
      description: description.trim(),
      linkUrl: type === 'link' ? req.body.linkUrl : '',
      fileUrls: stored.map((item) => item.url),
      fileUrl: stored[0]?.url || '',
      thumbnailUrl: stored[0]?.thumbnailUrl || '',
      originalFileNames: files.map(safeFileName),
      originalFileName: files[0] ? safeFileName(files[0]) : '',
      mimeType: files[0]?.mimetype || '',
      size: files.reduce((total, file) => total + file.size, 0),
      storageIds: stored.map((item) => item.storageId),
      storageResourceTypes: stored.map((item) => item.storageResourceType),
    })
    persisted = true
    await deliverable.populate('submittedBy', 'displayName username avatarUrl')
    await createNotification({
      recipient: project.owner,
      type: 'deliverable_submitted',
      title: 'New work submitted',
      body: `${req.user.displayName} submitted "${deliverable.title}" to "${project.title}".`,
      relatedEntityType: 'Project',
      relatedEntityId: project._id,
    })
    emitDeliverable(req, project._id, deliverable, 'created')
    res.status(201).json({ deliverable })
  } catch (error) {
    if (!persisted) {
      try { await removeDeliverableFiles(stored.map((item) => item.storageId), stored.map((item) => item.storageResourceType)) }
      catch (cleanupError) { console.error('Deliverable upload cleanup failed:', cleanupError.message) }
    }
    console.error('Deliverable upload failed:', error.message)
    res.status(500).json({ message: 'Deliverable upload failed' })
  }
})

router.patch('/:id/deliverables/:deliverableId', deliverableUploadLimiter, parseDeliverableFiles, async (req, res) => {
  const stored = []
  let persisted = false
  try {
    const project = await getDeliverableProject(req, res)
    if (!project) return
    if (!mongoose.isValidObjectId(req.params.deliverableId)) return res.status(400).json({ message: 'Invalid deliverable ID' })
    const deliverable = await Deliverable.findOne({ _id: req.params.deliverableId, project: project._id })

    if (req.body.status !== undefined) {
      if (!project.owner.equals(req.user._id)) return res.status(403).json({ message: 'Only the project owner can review deliverables' })
      if (!['approved', 'changes_requested'].includes(req.body.status)) return res.status(400).json({ message: 'Choose Approved or Changes Requested' })
      if (typeof (req.body.ownerFeedback || '') !== 'string' || (req.body.ownerFeedback || '').trim().length > 1000) {
        return res.status(400).json({ message: 'Review comment must be 1000 characters or fewer' })
      }
      if (!deliverable) {
        const video = await Video.findOne({ _id: req.params.deliverableId, project: project._id })
        if (!video) return res.status(404).json({ message: 'Deliverable not found' })
        video.status = req.body.status
        video.ownerFeedback = (req.body.ownerFeedback || '').trim()
        await video.save()
        await video.populate('uploader', 'displayName username avatarUrl')
        const legacyVideo = {
          _id: video._id,
          project: video.project,
          submittedBy: video.uploader,
          type: 'video',
          workType: video.workType || 'Video Editing',
          title: video.title || 'Untitled video',
          description: video.description || '',
          fileUrl: video.videoUrl,
          fileUrls: [video.videoUrl],
          thumbnailUrl: video.thumbnailUrl || '',
          mimeType: video.mimeType || 'video/mp4',
          size: video.fileSize || 0,
          status: video.status,
          ownerFeedback: video.ownerFeedback || '',
          createdAt: video.createdAt,
          legacyVideo: true,
        }
        await createNotification({
          recipient: video.uploader._id,
          type: 'deliverable_reviewed',
          title: req.body.status === 'approved' ? 'Work approved' : 'Changes requested',
          body: `The owner reviewed "${video.title}" in "${project.title}".`,
          relatedEntityType: 'Project',
          relatedEntityId: project._id,
        })
        emitDeliverable(req, project._id, legacyVideo, 'updated')
        return res.json({ deliverable: legacyVideo })
      }
      deliverable.status = req.body.status
      deliverable.ownerFeedback = (req.body.ownerFeedback || '').trim()
      await deliverable.save()
      await deliverable.populate('submittedBy', 'displayName username avatarUrl')
      await createNotification({
        recipient: deliverable.submittedBy._id,
        type: 'deliverable_reviewed',
        title: req.body.status === 'approved' ? 'Work approved' : 'Changes requested',
        body: `The owner reviewed "${deliverable.title}" in "${project.title}".`,
        relatedEntityType: 'Project',
        relatedEntityId: project._id,
      })
      emitDeliverable(req, project._id, deliverable, 'updated')
      return res.json({ deliverable })
    }

    if (!deliverable) return res.status(404).json({ message: 'Deliverable not found' })
    if (!deliverable.submittedBy.equals(req.user._id)) return res.status(403).json({ message: 'Only the submitter can replace this deliverable' })
    if (req.body.title !== undefined && (typeof req.body.title !== 'string' || !req.body.title.trim() || req.body.title.trim().length > 100)) {
      return res.status(400).json({ message: 'Title is required and must be 100 characters or fewer' })
    }
    if (req.body.description !== undefined && (typeof req.body.description !== 'string' || req.body.description.trim().length > 1000)) {
      return res.status(400).json({ message: 'Description must be 1000 characters or fewer' })
    }
    const files = req.files || []
    if (files.length) {
      if (req.query.type !== deliverable.type) return res.status(400).json({ message: 'Deliverable type does not match the upload type' })
      if (deliverable.type !== 'image' && files.length !== 1) return res.status(400).json({ message: 'Choose one file for this work type' })
      const fileType = deliverable.type === 'document' ? 'document' : deliverable.type
      for (const file of files) {
        try { validateWorkSampleFile(fileType, file) } catch (error) {
          return res.status(file.size > getWorkSampleFileLimit(fileType) ? 413 : 400).json({ message: error.message })
        }
      }
      for (const file of files) stored.push({ ...await storeDeliverableFile(file), file })
    } else if (deliverable.type === 'link' && req.body.linkUrl !== undefined) {
      try { deliverable.linkUrl = validateExternalSampleUrl(req.body.linkUrl) } catch (error) { return res.status(400).json({ message: error.message }) }
    } else if (req.body.linkUrl !== undefined) {
      return res.status(400).json({ message: 'Only link deliverables can be replaced with a URL' })
    }
    const oldIds = deliverable.storageIds
    const oldTypes = deliverable.storageResourceTypes
    if (stored.length) {
      deliverable.fileUrls = stored.map((item) => item.url)
      deliverable.fileUrl = stored[0].url
      deliverable.thumbnailUrl = stored[0].thumbnailUrl
      deliverable.originalFileNames = files.map(safeFileName)
      deliverable.originalFileName = safeFileName(files[0])
      deliverable.mimeType = files[0].mimetype
      deliverable.size = files.reduce((total, file) => total + file.size, 0)
      deliverable.storageIds = stored.map((item) => item.storageId)
      deliverable.storageResourceTypes = stored.map((item) => item.storageResourceType)
    }
    if (req.body.title !== undefined) {
      deliverable.title = req.body.title.trim()
    }
    if (req.body.description !== undefined) {
      deliverable.description = req.body.description.trim()
    }
    deliverable.status = 'submitted'
    deliverable.ownerFeedback = ''
    await deliverable.save()
    persisted = true
    if (stored.length) await removeDeliverableFiles(oldIds, oldTypes)
    await deliverable.populate('submittedBy', 'displayName username avatarUrl')
    emitDeliverable(req, project._id, deliverable, 'updated')
    res.json({ deliverable })
  } catch (error) {
    if (!persisted) {
      try { await removeDeliverableFiles(stored.map((item) => item.storageId), stored.map((item) => item.storageResourceType)) }
      catch (cleanupError) { console.error('Deliverable replacement cleanup failed:', cleanupError.message) }
    }
    console.error('Failed to update deliverable:', error.message)
    res.status(500).json({ message: 'Failed to update deliverable' })
  }
})

router.delete('/:id/deliverables/:deliverableId', async (req, res) => {
  try {
    const project = await getDeliverableProject(req, res)
    if (!project) return
    if (!mongoose.isValidObjectId(req.params.deliverableId)) return res.status(400).json({ message: 'Invalid deliverable ID' })
    const deliverable = await Deliverable.findOne({ _id: req.params.deliverableId, project: project._id })
    if (!deliverable) return res.status(404).json({ message: 'Deliverable not found' })
    if (!project.owner.equals(req.user._id) && !deliverable.submittedBy.equals(req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    await removeDeliverableFiles(deliverable.storageIds, deliverable.storageResourceTypes)
    await deliverable.deleteOne()
    emitDeliverable(req, project._id, { _id: deliverable._id }, 'deleted')
    res.json({ message: 'Deliverable deleted' })
  } catch (error) {
    console.error('Failed to delete deliverable:', error.message)
    res.status(500).json({ message: 'Failed to delete deliverable' })
  }
})

// My projects (owned or member)
router.get('/mine', async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    })
      .populate('owner', 'displayName username avatarUrl')
      .populate('members.user', 'displayName username avatarUrl')
      .sort({ updatedAt: -1 })
      .lean()
    res.json({ projects })
  } catch {
    res.status(500).json({ message: 'Failed to load projects' })
  }
})

// Project work agreements. Members only receive their own agreement.
router.get('/:id/budget', async (req, res) => {
  try {
    if (!hasValidBudgetIds(req, res, 'id')) return
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    if (!isProjectMember(project, req.user._id)) return res.status(403).json({ message: 'Forbidden' })

    const agreements = await WorkAgreement.find({ project: project._id })
      .populate('member', 'displayName username avatarUrl')
      .sort({ createdAt: 1 })
    const agreedTotal = agreements.reduce((total, agreement) => total + (agreement.agreedPrice || 0), 0)
    if (isProjectOwner(project, req.user._id)) {
      return res.json({ agreements, totals: getWorkAgreementTotals(agreements) })
    }

    const ownAgreement = agreements.find((agreement) => agreement.member?._id?.equals(req.user._id))
    res.json({
      agreements: ownAgreement ? [ownAgreement] : [],
      totals: { agreedTotal },
    })
  } catch {
    res.status(500).json({ message: 'Failed to load project budget' })
  }
})

// Set or update a member's planned price range (owner only).
router.put('/:id/budget/:memberId/range', async (req, res) => {
  try {
    if (!hasValidBudgetIds(req, res, 'id', 'memberId')) return
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    if (!isProjectOwner(project, req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    if (!isBudgetEditable(project, res)) return
    if (!isCurrentProjectMember(project, req.params.memberId) || isProjectOwner(project, req.params.memberId)) {
      return res.status(400).json({ message: 'Select a current project member other than the owner' })
    }

    const role = typeof req.body.role === 'string' ? req.body.role.trim() : ''
    const minPrice = parseWorkPrice(req.body.minPrice)
    const maxPrice = parseWorkPrice(req.body.maxPrice)
    if (!role || role.length > 100) return res.status(400).json({ message: 'Role is required and must be 100 characters or fewer' })
    if (!minPrice || !maxPrice || minPrice > maxPrice) {
      return res.status(400).json({ message: 'Enter valid prices where the minimum is less than or equal to the maximum' })
    }

    let agreement = await WorkAgreement.findOne({ project: project._id, member: req.params.memberId })
    if (agreement?.status === 'agreed') return res.status(409).json({ message: 'Agreed prices are locked' })
    if (!agreement) {
      agreement = new WorkAgreement({
        project: project._id,
        member: req.params.memberId,
        role,
        minPrice,
        maxPrice,
      })
    } else {
      agreement.role = role
      agreement.minPrice = minPrice
      agreement.maxPrice = maxPrice
      if (agreement.status === 'declined') agreement.status = 'open'
      if (agreement.offerPrice != null) {
        agreement.status = agreement.offerPrice >= minPrice && agreement.offerPrice <= maxPrice
          ? 'proposed'
          : 'outside_range'
      }
    }
    agreement.history.push({ action: 'range_set', by: req.user._id, price: null })
    await agreement.save()
    await createNotification({
      recipient: agreement.member,
      type: 'work_range_set',
      title: 'Work price range set',
      body: `A work price range has been set for your role "${agreement.role}" in "${project.title}".`,
      relatedEntityType: 'Project',
      relatedEntityId: project._id,
    })
    await agreement.populate('member', 'displayName username avatarUrl')
    res.status(200).json({ agreement })
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'A price range already exists for this member' })
    res.status(500).json({ message: 'Failed to set work price range' })
  }
})

// Submit a price offer (the assigned member only).
router.post('/:id/budget/:memberId/offer', async (req, res) => {
  try {
    if (!hasValidBudgetIds(req, res, 'id', 'memberId')) return
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    if (!req.user._id.equals(req.params.memberId)) return res.status(403).json({ message: 'Forbidden' })
    if (!isCurrentProjectMember(project, req.params.memberId)) return res.status(403).json({ message: 'Forbidden' })
    if (!isBudgetEditable(project, res)) return

    const agreement = await WorkAgreement.findOne({ project: project._id, member: req.params.memberId })
    if (!agreement) return res.status(404).json({ message: 'Set a price range before sending an offer' })
    if (!req.user._id.equals(agreement.member)) return res.status(403).json({ message: 'Only the assigned member can submit an offer' })
    if (agreement.status === 'agreed') return res.status(409).json({ message: 'Agreed prices are locked' })
    if (['proposed', 'outside_range'].includes(agreement.status)) {
      return res.status(409).json({ message: 'Your offer is awaiting the owner’s decision' })
    }
    const offerPrice = parseWorkPrice(req.body.offerPrice)
    if (!offerPrice) return res.status(400).json({ message: 'Enter a valid price greater than zero' })

    agreement.offerPrice = offerPrice
    agreement.agreedPrice = null
    agreement.status = offerPrice >= agreement.minPrice && offerPrice <= agreement.maxPrice
      ? 'proposed'
      : 'outside_range'
    agreement.history.push({ action: 'offer_sent', by: req.user._id, price: offerPrice })
    await agreement.save()
    await createNotification({
      recipient: project.owner,
      type: 'work_offer_sent',
      title: 'Work price offer received',
      body: `${req.user.displayName} sent a work price offer for "${project.title}".`,
      relatedEntityType: 'Project',
      relatedEntityId: project._id,
    })
    await agreement.populate('member', 'displayName username avatarUrl')
    res.status(200).json({ agreement })
  } catch {
    res.status(500).json({ message: 'Failed to submit work price offer' })
  }
})

// Agree to or decline an offer (owner only).
router.patch('/:id/budget/:memberId/decision', async (req, res) => {
  try {
    if (!hasValidBudgetIds(req, res, 'id', 'memberId')) return
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    if (!isProjectOwner(project, req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    if (!isBudgetEditable(project, res)) return
    if (!['agree', 'decline'].includes(req.body.decision)) {
      return res.status(400).json({ message: 'Decision must be agree or decline' })
    }

    const agreement = await WorkAgreement.findOne({ project: project._id, member: req.params.memberId })
    if (!agreement || !['proposed', 'outside_range'].includes(agreement.status)) {
      return res.status(409).json({ message: 'There is no offer to review' })
    }
    const offerPrice = agreement.offerPrice
    if (req.body.decision === 'agree') {
      agreement.agreedPrice = offerPrice
      agreement.status = 'agreed'
    } else {
      agreement.offerPrice = null
      agreement.agreedPrice = null
      agreement.status = 'declined'
    }
    agreement.history.push({
      action: req.body.decision === 'agree' ? 'offer_agreed' : 'offer_declined',
      by: req.user._id,
      price: offerPrice,
    })
    await agreement.save()
    await createNotification({
      recipient: agreement.member,
      type: 'work_offer_decision',
      title: req.body.decision === 'agree' ? 'Work price agreed' : 'Work price offer declined',
      body: req.body.decision === 'agree'
        ? `Your work price offer for "${project.title}" was agreed.`
        : `Your work price offer for "${project.title}" was declined. You can send a new offer.`,
      relatedEntityType: 'Project',
      relatedEntityId: project._id,
    })
    await agreement.populate('member', 'displayName username avatarUrl')
    res.json({ agreement })
  } catch {
    res.status(500).json({ message: 'Failed to record work price decision' })
  }
})

// List / search projects
router.get('/', async (req, res) => {
  try {
    const { q, skills, status, page = 1, limit = 20 } = req.query
    const filter = { visibility: 'public' }
    if (q) filter.title = { $regex: q, $options: 'i' }
    if (skills) filter.requiredSkills = { $in: skills.split(',') }
    if (status) filter.status = status

    const projects = await Project.find(filter)
      .populate('owner', 'displayName username avatarUrl')
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean()
    res.json({ projects })
  } catch {
    res.status(500).json({ message: 'Failed to load projects' })
  }
})

// Create project
router.post('/', async (req, res) => {
  try {
    const { title, description, goals, requiredSkills, visibility, platform, customPlatform, difficultyLevel, maxMembers, duration } = req.body
    if (!title) return res.status(400).json({ message: 'Title is required' })
    const project = await Project.create({
      title, description, goals, requiredSkills, visibility, platform, customPlatform, difficultyLevel, maxMembers, duration,
      owner: req.user._id,
      members: [{ user: req.user._id, role: 'owner' }],
    })
    res.status(201).json({ project })
  } catch {
    res.status(500).json({ message: 'Failed to create project' })
  }
})

// Get single project
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'displayName username avatarUrl')
      .populate('members.user', 'displayName username avatarUrl')
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember = project.members.some((m) => m.user._id.equals(req.user._id)) || project.owner._id.equals(req.user._id)
    if (project.visibility === 'private' && !isMember)
      return res.status(403).json({ message: 'Access denied' })
    res.json({ project })
  } catch {
    res.status(500).json({ message: 'Failed to load project' })
  }
})

// Update project (owner only)
router.patch('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Not found' })
    if (!project.owner.equals(req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    const allowed = ['title', 'description', 'goals', 'requiredSkills', 'visibility', 'status', 'platform', 'customPlatform', 'difficultyLevel', 'maxMembers', 'duration', 'coverImage']
    allowed.forEach((k) => { if (req.body[k] !== undefined) project[k] = req.body[k] })
    await project.save()
    res.json({ project })
  } catch {
    res.status(500).json({ message: 'Update failed' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Not found' })
    if (!project.owner.equals(req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    await Project.deleteOne({ _id: project._id })
    res.json({ message: 'Project deleted' })
  } catch {
    res.status(500).json({ message: 'Failed to delete project' })
  }
})

// Send join request
router.post('/:id/requests', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const recipientId = req.body.recipientId
    const isInvitation = Boolean(recipientId)
    if (isInvitation && !isProjectOwner(project, req.user._id)) {
      return res.status(403).json({ message: 'Only the project owner can invite collaborators' })
    }
    if (isInvitation && !mongoose.isValidObjectId(recipientId)) {
      return res.status(400).json({ message: 'Invalid invite recipient' })
    }
    const recipient = isInvitation ? await User.findById(recipientId).select('_id status') : project.owner
    if (!recipient || (isInvitation && recipient.status !== 'active')) {
      return res.status(404).json({ message: 'Invite recipient not found' })
    }
    const requestRecipientId = isInvitation ? recipient._id : project.owner
    const joiningUserId = isInvitation ? requestRecipientId : req.user._id
    const alreadyMember = project.members.some((m) => m.user.equals(joiningUserId))
    if (alreadyMember) return res.status(400).json({ message: 'Already a member' })
    if (isInvitation && String(requestRecipientId) === String(project.owner)) {
      return res.status(400).json({ message: 'The project owner is already a member' })
    }
    const sender = req.user._id
    const existing = await CollaborationRequest.findOne({
      project: project._id,
      sender,
      recipient: requestRecipientId,
      status: 'pending',
    })
    if (existing) return res.status(409).json({ message: 'Request already pending' })
    const request = await CollaborationRequest.create({
      project: project._id,
      sender,
      recipient: requestRecipientId,
      type: isInvitation ? 'invitation' : 'join_request',
      message: req.body.message || '',
    })
    const recipientRoom = `user:${requestRecipientId}`
    const io = req.app.get('io')
    io?.to(recipientRoom).emit('project:request:new', {
      projectId: String(project._id),
      requestId: String(request._id),
    })
    const notification = await createNotification({
      recipient: requestRecipientId,
      type: isInvitation ? 'project_invite' : 'join_request',
      title: isInvitation ? `Invitation to join ${project.title}` : 'New collaboration request',
      body: isInvitation
        ? `${req.user.displayName} invited you to collaborate on "${project.title}".`
        : `${req.user.displayName} wants to join your project "${project.title}".`,
      relatedEntityType: isInvitation ? 'CollaborationRequest' : 'Project',
      relatedEntityId: isInvitation ? request._id : project._id,
    })
    if (notification) {
      io?.to(recipientRoom).emit('notification:new', notification.toObject?.() || notification)
    }
    res.status(201).json({ request })
  } catch {
    res.status(500).json({ message: 'Failed to send request' })
  }
})

// Owner views requests
router.get('/:id/requests', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
    if (!project) return res.status(404).json({ message: 'Not found' })
    if (!isProjectOwner(project, req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    const requests = await CollaborationRequest.find({ project: project._id })
      .populate('sender', 'displayName username avatarUrl')
    res.json({ requests })
  } catch {
    res.status(500).json({ message: 'Failed to load requests' })
  }
})

export default router
