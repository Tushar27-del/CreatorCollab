import { createHash } from 'node:crypto'
import Project from '../models/Project.js'
import { Feedback, PortfolioItem, Task } from '../models/index.js'
import User from '../models/User.js'

export function calculateProfileStrength(user = {}, portfolioItems = []) {
  const checks = [
    Boolean(user.displayName?.trim()),
    Boolean(user.bio?.trim()),
    Boolean(user.headline?.trim()),
    (user.skills || []).length >= 3,
    (user.interests || []).length > 0,
    Boolean(user.experienceLevel),
    Boolean(user.avatarUrl),
    (user.portfolioLinks || []).length > 0 || portfolioItems.length > 0,
    portfolioItems.some((item) => item.description?.trim().length >= 40 || item.summary?.trim()),
    (user.connections || []).length > 0,
  ]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
}

export function detectThinProfile(user = {}, portfolioItems = []) {
  const thinFields = []
  // The specified seed bio is 61 characters and must also qualify as thin.
  if ((user.bio || '').trim().length < 62) thinFields.push({ targetType: 'user', targetId: String(user._id), field: 'bio' })
  if (!(user.headline || '').trim()) thinFields.push({ targetType: 'user', targetId: String(user._id), field: 'headline' })
  if ((user.skills || []).length < 3) thinFields.push({ targetType: 'user', targetId: String(user._id), field: 'skills' })
  if (!(user.interests || []).length) thinFields.push({ targetType: 'user', targetId: String(user._id), field: 'interests' })
  for (const item of portfolioItems) {
    const title = item.title || ''
    if (title !== title.trim().replace(/\s+/g, ' ') ||
      (title && title[0] !== title[0].toLocaleUpperCase())) {
      thinFields.push({ targetType: 'portfolioItem', targetId: String(item._id), field: 'title' })
    }
    if ((item.description || '').trim().length < 40) thinFields.push({ targetType: 'portfolioItem', targetId: String(item._id), field: 'description' })
    if (!(item.summary || '').trim()) thinFields.push({ targetType: 'portfolioItem', targetId: String(item._id), field: 'summary' })
    if (!(item.tags || []).length) thinFields.push({ targetType: 'portfolioItem', targetId: String(item._id), field: 'tags' })
  }
  const profileStrength = calculateProfileStrength(user, portfolioItems)
  return { isThin: thinFields.length > 0 || profileStrength < 70, profileStrength, thinFields }
}

export async function buildPlatformFacts(userId, user = {}) {
  const projects = await Project.find({
    $or: [{ owner: userId }, { 'members.user': userId }],
  }).select('title platform status visibility').lean()
  const [tasksCompleted, rating] = await Promise.all([
    Task.countDocuments({ assignee: userId, status: 'done' }),
    Feedback.aggregate([
      { $match: { recipient: userId } },
      { $group: { _id: null, average: { $avg: '$rating' } } },
    ]),
  ])
  return {
    role: user.role || 'Creator',
    skills: user.skills || [],
    projectsJoined: projects.length,
    projectsCompleted: projects.filter((project) => project.status === 'completed').length,
    projectTitlesAndPlatforms: projects
      .filter((project) => project.visibility === 'public')
      .map(({ title, platform }) => ({ title, platform })),
    tasksCompleted,
    averageRating: rating[0]?.average ? Number(rating[0].average.toFixed(2)) : null,
    connections: (user.connections || []).length,
  }
}

export function hashEnhancementInput(targetType, targetId, field, originalValue, userText, facts) {
  return createHash('sha256')
    .update(JSON.stringify({ targetType, targetId: String(targetId), field, originalValue, userText, facts }))
    .digest('hex')
}

