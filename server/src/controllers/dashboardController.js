import Project from '../models/Project.js'
import { Task, Notification, Message, Feedback, CollaborationRequest } from '../models/index.js'
import { PortfolioItem } from '../models/index.js'
import User from '../models/User.js'
import { maybeQueueDashboardEnhancement, calculateProfileStrength } from '../services/aiEnhancementService.js'

export async function summary(req, res) {
  try {
    const userId = req.user._id
    maybeQueueDashboardEnhancement(userId).catch(() => {})
    const [projects, tasksAssigned, portfolioProjects, notifCount, msgCount] = await Promise.all([
      Project.countDocuments({ $or: [{ owner: userId }, { 'members.user': userId }] }),
      Task.countDocuments({ assignee: userId, status: { $ne: 'done' } }),
      PortfolioItem.countDocuments({ owner: userId }),
      Notification.countDocuments({ recipient: userId, readAt: null }),
      Message.countDocuments({ project: { $exists: true } }),
    ])

    const connections = req.user.connections?.length || 0
    const portfolioItems = await PortfolioItem.find({ owner: userId }).select('description summary').lean()
    const profileStrength = calculateProfileStrength(req.user, portfolioItems)

    res.json({
      greetingName: req.user.displayName,
      stats: { projects, tasksAssigned, peopleConnected: connections, portfolioProjects },
      level: req.user.gamificationLevel,
      xp: req.user.xp,
      xpToNext: req.user.xpToNext,
      growthStep: req.user.growthStep,
      profileStrength,
    })
  } catch {
    res.status(500).json({ message: 'Failed to load dashboard' })
  }
}

export async function recommended(req, res) {
  try {
    const skills = req.user.skills || []
    const query = skills.length
      ? { requiredSkills: { $in: skills }, status: 'open', visibility: 'public' }
      : { status: 'open', visibility: 'public' }

    const projects = await Project.find(query)
      .populate('owner', 'displayName username avatarUrl')
      .limit(6)
      .lean()

    // Attach member count
    const result = projects.map((p) => ({ ...p, members: p.members?.length || 0 }))
    res.json({ projects: result })
  } catch {
    res.status(500).json({ message: 'Failed to load recommended projects' })
  }
}

export async function upcomingTasks(req, res) {
  try {
    const tasks = await Task.find({
      assignee: req.user._id,
      status: { $in: ['todo', 'in_progress'] },
    })
      .sort({ dueDate: 1, createdAt: 1 })
      .limit(5)
      .lean()

    const now = new Date()
    const result = tasks.map((t) => {
      let dueLabel = 'No due date'
      if (t.dueDate) {
        const diff = Math.ceil((new Date(t.dueDate) - now) / 86400000)
        if (diff === 0) dueLabel = 'Today'
        else if (diff === 1) dueLabel = 'Tomorrow'
        else dueLabel = new Date(t.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
      }
      return { ...t, dueLabel }
    })

    res.json({ tasks: result })
  } catch {
    res.status(500).json({ message: 'Failed to load tasks' })
  }
}

export async function notificationCount(req, res) {
  try {
    const count = await Notification.countDocuments({ recipient: req.user._id, readAt: null })
    res.json({ count })
  } catch {
    res.status(500).json({ message: 'Failed to load count' })
  }
}

export async function unreadMessageCount(req, res) {
  try {
    // Count projects the user is in that have messages newer than their last visit
    // Simple approach: count total messages in user's projects from last 24h
    const userId = req.user._id
    const userProjects = await Project.find({
      $or: [{ owner: userId }, { 'members.user': userId }],
    }).select('_id').lean()
    const projectIds = userProjects.map((p) => p._id)
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const [messageCount, invitationCount] = await Promise.all([
      Message.countDocuments({
        project: { $in: projectIds },
        sender: { $ne: userId },
        createdAt: { $gte: since },
      }),
      CollaborationRequest.countDocuments({ recipient: userId, type: 'invitation', status: 'pending' }),
    ])
    const count = messageCount + invitationCount
    res.json({ count })
  } catch {
    res.status(500).json({ message: 'Failed to load count' })
  }
}

export async function growth(req, res) {
  try {
    const userId = req.user._id

    const [projectsJoined, tasksCompleted, feedbackReceived, projectsCompleted, portfolioCount] = await Promise.all([
      Project.countDocuments({ $or: [{ owner: userId }, { 'members.user': userId }] }),
      Task.countDocuments({ assignee: userId, status: 'done' }),
      Feedback.countDocuments({ recipient: userId }),
      Project.countDocuments({
        status: 'completed',
        $or: [{ owner: userId }, { 'members.user': userId }],
      }),
      PortfolioItem.countDocuments({ owner: userId }),
    ])

    const tasksTotal = await Task.countDocuments({ assignee: userId })

    // Compute growthStep based on real activity
    let growthStep = 1
    if (projectsJoined > 0) growthStep = 2
    if (tasksCompleted > 0) growthStep = 3
    if (feedbackReceived > 0) growthStep = 4
    if (projectsCompleted > 0) growthStep = 5
    if (portfolioCount > 0) growthStep = 6

    // XP: 50 per project joined, 20 per task done, 30 per feedback, 100 per completed project, 50 per portfolio item
    const xp = (projectsJoined * 50) + (tasksCompleted * 20) + (feedbackReceived * 30) + (projectsCompleted * 100) + (portfolioCount * 50)
    const xpToNext = (Math.floor(xp / 500) + 1) * 500
    const level = Math.floor(xp / 500) + 1

    // Persist updated values
    await User.findByIdAndUpdate(userId, { growthStep, xp, xpToNext, gamificationLevel: level })

    res.json({
      growthStep,
      xp,
      xpToNext,
      level,
      stats: {
        projectsJoined,
        tasksTotal,
        tasksCompleted,
        feedbackReceived,
        projectsCompleted,
        portfolioCount,
      },
    })
  } catch {
    res.status(500).json({ message: 'Failed to load growth data' })
  }
}
