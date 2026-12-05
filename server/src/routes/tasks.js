import { Router } from 'express'
import { protect } from '../middleware/auth.js'
import { Task, CollaborationRequest, Notification, Video } from '../models/index.js'
import Project from '../models/Project.js'
import { createNotification } from '../utils/createNotification.js'
import { uploadVideo } from '../middleware/upload.js'
import { uploadToCloudinary } from '../config/cloudinary.js'
import { deleteLocalVideo, saveVideoLocally } from '../services/localVideoStorage.js'
import { getWorkSampleFileLimit, validateWorkSampleFile } from '../services/workSampleValidation.js'

const router = Router()
router.use(protect)

// ─── Tasks ────────────────────────────────────────────────────────────────────

// GET /tasks/mine — tasks assigned to or created by the current user
router.get('/mine', async (req, res) => {
  try {
    const tasks = await Task.find({
      $or: [{ assignee: req.user._id }, { createdBy: req.user._id }],
    })
      .populate('project', 'title')
      .populate('assignee', 'displayName username avatarUrl')
      .populate('createdBy', 'displayName username')
      .sort({ createdAt: -1 })
    res.json({ tasks })
  } catch {
    res.status(500).json({ message: 'Failed to load tasks' })
  }
})

// IMPORTANT: /project/:projectId/videos MUST be registered before /project/:projectId
// otherwise Express matches "videos" as the :projectId param and this route is unreachable.

// GET /tasks/project/:projectId/videos — list videos for a project
router.get('/project/:projectId/videos', async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember =
      project.members.some((m) => m.user.equals(req.user._id)) ||
      project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Forbidden' })

    const videos = await Video.find({ project: project._id })
      .populate('uploader', 'displayName username avatarUrl')
      .sort({ createdAt: -1 })
    res.json({ videos })
  } catch {
    res.status(500).json({ message: 'Failed to load videos' })
  }
})

// GET /tasks/project/:projectId — list tasks for a project
router.get('/project/:projectId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Not found' })
    const isMember =
      project.members.some((m) => m.user.equals(req.user._id)) ||
      project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Forbidden' })
    const tasks = await Task.find({ project: project._id })
      .populate('assignee', 'displayName username avatarUrl')
      .populate('createdBy', 'displayName username')
      .sort({ createdAt: -1 })
    res.json({ tasks })
  } catch {
    res.status(500).json({ message: 'Failed to load tasks' })
  }
})

// POST /tasks/project/:projectId — create a task
router.post('/project/:projectId', async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Not found' })
    const isMember =
      project.members.some((m) => m.user.equals(req.user._id)) ||
      project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Forbidden' })
    const { title, description, assignee, priority, dueDate } = req.body
    if (!title?.trim()) return res.status(400).json({ message: 'Title required' })
    const isValidAssignee = !assignee ||
      project.owner.equals(assignee) ||
      project.members.some((member) => member.user.equals(assignee))
    if (!isValidAssignee) return res.status(400).json({ message: 'Assignee must be a project member' })
    const task = await Task.create({
      project: project._id,
      title: title.trim(),
      description,
      assignee: assignee || null,
      priority,
      dueDate: dueDate || null,
      createdBy: req.user._id,
    })
    const populated = await task.populate('assignee', 'displayName username avatarUrl')
    await populated.populate('project', 'title')
    emitTaskUpdate(req, project._id, populated, [populated.assignee?._id, req.user._id])
    res.status(201).json({ task: populated })
  } catch {
    res.status(500).json({ message: 'Failed to create task' })
  }
})

// PATCH /tasks/:id — update a task (any member)
router.patch('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
    if (!task) return res.status(404).json({ message: 'Not found' })
    const project = await Project.findById(task.project)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember =
      project.members.some((m) => m.user.equals(req.user._id)) ||
      project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Forbidden' })
    const previousAssignee = task.assignee
    const allowed = ['title', 'description', 'assignee', 'priority', 'status', 'dueDate']
    allowed.forEach((k) => { if (req.body[k] !== undefined) task[k] = req.body[k] })
    if (req.body.assignee) {
      const isValidAssignee = project.owner.equals(req.body.assignee) ||
        project.members.some((member) => member.user.equals(req.body.assignee))
      if (!isValidAssignee) return res.status(400).json({ message: 'Assignee must be a project member' })
    }
    await task.save()
    await task.populate('assignee', 'displayName username avatarUrl')
    await task.populate('project', 'title')
    emitTaskUpdate(req, project._id, task, [previousAssignee, task.assignee?._id, task.createdBy])
    res.json({ task })
  } catch {
    res.status(500).json({ message: 'Update failed' })
  }
})

// DELETE /tasks/:id — delete a task (project owner only)
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
    if (!task) return res.status(404).json({ message: 'Not found' })
    const project = await Project.findById(task.project)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    if (!project.owner.equals(req.user._id)) return res.status(403).json({ message: 'Forbidden' })
    await task.deleteOne()
    res.json({ message: 'Deleted' })
  } catch {
    res.status(500).json({ message: 'Delete failed' })
  }
})

function emitTaskUpdate(req, projectId, task, userIds) {
  const io = req.app.get('io')
  if (!io) return

  io.to(String(projectId)).emit('task:updated', task)
  for (const userId of new Set(userIds.filter(Boolean).map(String))) {
    io.to(`user:${userId}`).emit('task:updated', task)
  }
}

// ─── Video Routes ─────────────────────────────────────────────────────────────

// POST /tasks/upload-video/:projectId — upload a video (multipart/form-data)
router.post('/upload-video/:projectId', uploadVideo.single('video'), async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember =
      project.members.some((m) => m.user.equals(req.user._id)) ||
      project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Forbidden' })
    if (!req.file) return res.status(400).json({ message: 'No video file provided' })
    try {
      validateWorkSampleFile('video', req.file)
    } catch (error) {
      return res.status(req.file.size > getWorkSampleFileLimit('video') ? 413 : 400).json({ message: error.message })
    }

    let cloudinaryId
    let videoUrl
    let duration = 0
    try {
      const result = await uploadToCloudinary(req.file.buffer, 'creatorcollab/videos', {
        resource_type: 'video',
      })
      cloudinaryId = result.public_id
      videoUrl = result.secure_url
      duration = result.duration || 0
    } catch (err) {
      if (err.code !== 'CLOUDINARY_NOT_CONFIGURED') throw err
      const result = await saveVideoLocally(req.file.buffer, req.file.mimetype)
      cloudinaryId = result.publicId
      videoUrl = result.url
    }

    const video = await Video.create({
      project: project._id,
      title: req.body.title?.trim() || req.file.originalname,
      description: req.body.description?.trim() || '',
      uploader: req.user._id,
      cloudinaryId,
      videoUrl,
      duration,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
    })

    await video.populate('uploader', 'displayName username avatarUrl')
    res.status(201).json({ video })
  } catch (err) {
    console.error('Video upload error:', err)
    if (err.code === 'CLOUDINARY_NOT_CONFIGURED') {
      return res.status(503).json({ message: err.message })
    }
    res.status(500).json({ message: err.message || 'Video upload failed' })
  }
})

// DELETE /tasks/video/:id — delete a video (uploader or project owner)
router.delete('/video/:id', async (req, res) => {
  try {
    const video = await Video.findById(req.params.id)
    if (!video) return res.status(404).json({ message: 'Video not found' })
    const project = await Project.findById(video.project)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isProjectOwner = project.owner.equals(req.user._id)
    const isUploader = video.uploader.equals(req.user._id)
    if (!isProjectOwner && !isUploader) return res.status(403).json({ message: 'Forbidden' })
    await deleteLocalVideo(video.cloudinaryId)
    await video.deleteOne()
    res.json({ message: 'Video deleted' })
  } catch {
    res.status(500).json({ message: 'Delete failed' })
  }
})

// GET /tasks/video/:id/download — get download URL (members only)
router.get('/video/:id/download', async (req, res) => {
  try {
    const video = await Video.findById(req.params.id)
    if (!video) return res.status(404).json({ message: 'Video not found' })
    const project = await Project.findById(video.project)
    if (!project) return res.status(404).json({ message: 'Project not found' })
    const isMember =
      project.members.some((m) => m.user.equals(req.user._id)) ||
      project.owner.equals(req.user._id)
    if (!isMember) return res.status(403).json({ message: 'Forbidden' })
    res.json({ downloadUrl: video.videoUrl })
  } catch {
    res.status(500).json({ message: 'Download failed' })
  }
})

export { router as taskRouter }

// ─── Collaboration Requests ───────────────────────────────────────────────────
const reqRouter = Router()
reqRouter.use(protect)

reqRouter.get('/mine', async (req, res) => {
  try {
    const requests = await CollaborationRequest.find({
      recipient: req.user._id,
      type: 'invitation',
      status: 'pending',
    })
      .populate('sender', 'displayName username avatarUrl')
      .populate('project', 'title platform status')
      .sort({ createdAt: -1 })
    res.json({ requests })
  } catch {
    res.status(500).json({ message: 'Failed to load invitations' })
  }
})

reqRouter.patch('/:id', async (req, res) => {
  try {
    const request = await CollaborationRequest.findById(req.params.id)
    if (!request) return res.status(404).json({ message: 'Not found' })
    const { status } = req.body
    if (!['accepted', 'rejected', 'cancelled'].includes(status))
      return res.status(400).json({ message: 'Invalid status' })

    if (status === 'cancelled' && !request.sender.equals(req.user._id))
      return res.status(403).json({ message: 'Forbidden' })
    if (['accepted', 'rejected'].includes(status) && !request.recipient.equals(req.user._id))
      return res.status(403).json({ message: 'Forbidden' })
    if (request.status !== 'pending') return res.status(409).json({ message: 'This request is no longer pending' })

    const isInvitation = request.type === 'invitation'
    const project = await Project.findById(request.project)
    if (!project) return res.status(404).json({ message: 'Project not found' })

    request.status = status
    await request.save()

    if (status === 'accepted') {
      await Project.findByIdAndUpdate(request.project, {
        $addToSet: { members: { user: isInvitation ? request.recipient : request.sender, role: 'member' } },
      })
    }

    const io = req.app.get('io')
    if (isInvitation && ['accepted', 'rejected'].includes(status)) {
      await Notification.findOneAndUpdate(
        {
          recipient: request.recipient,
          type: 'project_invite',
          relatedEntityType: 'CollaborationRequest',
          relatedEntityId: request._id,
        },
        {
          type: 'project_invite_resolved',
          title: status === 'accepted' ? 'Invitation accepted' : 'Invitation declined',
          body: status === 'accepted'
            ? `You joined "${project.title}".`
            : `You declined the invitation to "${project.title}".`,
          readAt: new Date(),
        }
      )
    }

    if (['accepted', 'rejected'].includes(status)) {
      const notification = await createNotification({
        recipient: request.sender,
        type: isInvitation
          ? (status === 'accepted' ? 'project_invite_accepted' : 'project_invite_rejected')
          : (status === 'accepted' ? 'request_accepted' : 'request_rejected'),
        title: isInvitation
          ? (status === 'accepted' ? 'Project invitation accepted' : 'Project invitation declined')
          : (status === 'accepted' ? 'Collaboration request accepted!' : 'Collaboration request rejected'),
        body: isInvitation
          ? `${status === 'accepted' ? 'Your invite was accepted for' : 'Your invite was declined for'} "${project.title}".`
          : (status === 'accepted' ? 'You have been added to the project.' : 'Your request to join the project was not accepted.'),
        relatedEntityType: 'Project',
        relatedEntityId: request.project,
      })
      if (notification) {
        io?.to(`user:${request.sender}`).emit('notification:new', notification.toObject?.() || notification)
      }
    }
    if (isInvitation && status !== 'cancelled') {
      io?.to(`user:${request.recipient}`).emit('invitation:updated', { requestId: String(request._id) })
    }
    res.json({ request })
  } catch {
    res.status(500).json({ message: 'Update failed' })
  }
})

export { reqRouter as requestRouter }

// ─── Notifications ────────────────────────────────────────────────────────────
const notifRouter = Router()
notifRouter.use(protect)

notifRouter.get('/', async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 }).limit(50)
    res.json({ notifications })
  } catch {
    res.status(500).json({ message: 'Failed to load notifications' })
  }
})

notifRouter.patch('/:id/read', async (req, res) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { readAt: new Date() },
      { new: true }
    )
    if (!notif) return res.status(404).json({ message: 'Not found' })
    res.json({ notification: notif })
  } catch {
    res.status(500).json({ message: 'Update failed' })
  }
})

export { notifRouter as notificationRouter }
