/**
 * Recommendation Service
 * Scores creators for a given project using weighted signals.
 *
 * Weights (configurable):
 *   50% required-skill match
 *   20% experience + portfolio
 *   15% interest alignment
 *   10% collaboration history (completed projects)
 *   5%  availability (openToWork flag)
 */

import User from '../models/User.js'
import Project from '../models/Project.js'
import { expandSkillList, toCanonical } from './skillService.js'

const WEIGHTS = { skill: 0.50, experience: 0.20, interest: 0.15, history: 0.10, availability: 0.05 }

const EXP_SCORE = { beginner: 0.3, intermediate: 0.65, advanced: 1.0 }

/**
 * Score a single creator against a project's requirements.
 * Returns { score (0–100), reasons[] }
 */
function scoreCreator(creator, project, completedProjectIds) {
  const reasons = []
  let total = 0

  // --- Skill match (50%) ---
  const required = project.requiredSkills || []
  if (required.length > 0) {
    const expandedRequired = expandSkillList(required)
    const creatorCanonicals = (creator.skills || []).map((s) => toCanonical(s).toLowerCase())
    const expandedLower = expandedRequired.map((s) => s.toLowerCase())
    const matched = expandedLower.filter((s) => creatorCanonicals.includes(s))
    // Deduplicate by canonical
    const matchedCanonicals = new Set(matched.map((s) => toCanonical(s).toLowerCase()))
    const requiredCanonicals = new Set(required.map((s) => toCanonical(s).toLowerCase()))
    const matchRatio = matchedCanonicals.size / requiredCanonicals.size
    const skillScore = matchRatio * WEIGHTS.skill * 100
    total += skillScore
    if (matchedCanonicals.size > 0) {
      const matchedDisplay = [...matchedCanonicals].map((c) =>
        (creator.skills || []).find((s) => toCanonical(s).toLowerCase() === c) || c
      )
      reasons.push(`Matches ${matchedDisplay.join(', ')} skill${matchedDisplay.length > 1 ? 's' : ''}`)
    }
  } else {
    // No required skills — give partial credit
    total += WEIGHTS.skill * 100 * 0.5
  }

  // --- Experience + portfolio (20%) ---
  const expScore = EXP_SCORE[creator.experienceLevel] || 0.3
  const portfolioBonus = Math.min((creator.portfolioLinks?.length || 0) * 0.1, 0.3)
  const expTotal = Math.min(expScore + portfolioBonus, 1.0) * WEIGHTS.experience * 100
  total += expTotal
  if (creator.experienceLevel && creator.experienceLevel !== 'beginner') {
    reasons.push(`${creator.experienceLevel.charAt(0).toUpperCase() + creator.experienceLevel.slice(1)} experience level`)
  }
  if ((creator.portfolioLinks?.length || 0) > 0) {
    reasons.push(`Has ${creator.portfolioLinks.length} portfolio link${creator.portfolioLinks.length > 1 ? 's' : ''}`)
  }

  // --- Interest alignment (15%) ---
  const projectText = `${project.title} ${project.description} ${project.goals}`.toLowerCase()
  const interests = creator.interests || []
  const matchedInterests = interests.filter((i) => projectText.includes(i.toLowerCase()))
  if (interests.length > 0) {
    const interestRatio = matchedInterests.length / Math.min(interests.length, 5)
    total += interestRatio * WEIGHTS.interest * 100
    if (matchedInterests.length > 0) {
      reasons.push(`Interests align: ${matchedInterests.slice(0, 2).join(', ')}`)
    }
  }

  // --- Collaboration history (10%) ---
  const historyScore = Math.min(completedProjectIds * 0.25, 1.0) * WEIGHTS.history * 100
  total += historyScore
  if (completedProjectIds > 0) {
    reasons.push(`Has completed ${completedProjectIds} project${completedProjectIds > 1 ? 's' : ''}`)
  }

  // --- Availability (5%) ---
  if (creator.openToWork) {
    total += WEIGHTS.availability * 100
    reasons.push('Open to work')
  }

  return {
    score: Math.round(Math.min(total, 100)),
    reasons,
  }
}

/**
 * Get top N recommended creators for a project.
 * Excludes the project owner and existing members.
 */
export async function getRecommendations(projectId, requestingUserId, limit = 10) {
  const project = await Project.findById(projectId).lean()
  if (!project) throw new Error('Project not found')

  // Build exclusion list: owner + all members
  const excludeIds = new Set([
    project.owner.toString(),
    ...project.members.map((m) => m.user.toString()),
  ])

  // Fetch public creators not in exclusion list
  const candidates = await User.find({
    _id: { $nin: [...excludeIds] },
    profileVisibility: 'public',
  })
    .select('displayName username avatarUrl bio skills interests experienceLevel taskCharges portfolioLinks openToWork')
    .lean()

  // Get completed project counts per candidate in one query
  const candidateIds = candidates.map((c) => c._id)
  const completedProjects = await Project.aggregate([
    {
      $match: {
        status: 'completed',
        $or: [
          { owner: { $in: candidateIds } },
          { 'members.user': { $in: candidateIds } },
        ],
      },
    },
    { $unwind: { path: '$members', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: null,
        pairs: {
          $push: {
            $cond: [
              { $in: ['$owner', candidateIds] },
              { userId: '$owner', projectId: '$_id' },
              { userId: '$members.user', projectId: '$_id' },
            ],
          },
        },
      },
    },
  ])

  // Build a simple count map
  const completedCountMap = {}
  if (completedProjects.length > 0) {
    for (const pair of completedProjects[0].pairs || []) {
      if (!pair.userId) continue
      const key = pair.userId.toString()
      completedCountMap[key] = (completedCountMap[key] || 0) + 1
    }
  }

  // Score all candidates
  const scored = candidates.map((creator) => {
    const completedCount = completedCountMap[creator._id.toString()] || 0
    const { score, reasons } = scoreCreator(creator, project, completedCount)
    return { creator, score, reasons }
  })

  // Sort descending, take top N
  scored.sort((a, b) => b.score - a.score)
  const top = scored.slice(0, limit)

  return top.map(({ creator, score, reasons }) => ({
    _id: creator._id,
    displayName: creator.displayName,
    username: creator.username,
    avatarUrl: creator.avatarUrl,
    bio: creator.bio,
    skills: creator.skills,
    experienceLevel: creator.experienceLevel,
    taskCharges: creator.taskCharges || [],
    portfolioLinks: creator.portfolioLinks,
    openToWork: creator.openToWork,
    score,
    explanation: reasons.length > 0
      ? `Recommended because: ${reasons.join('; ')}.`
      : 'Matches general project criteria.',
  }))
}
