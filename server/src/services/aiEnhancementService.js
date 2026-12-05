import { AiEnhancementRun, AiSuggestion, PortfolioItem } from '../models/index.js'
import User from '../models/User.js'
import {
  buildPlatformFacts,
  calculateProfileStrength,
  detectThinProfile,
  hashEnhancementInput,
} from './profileEnhancement.js'
import { createHash } from 'node:crypto'
import { requestEnhancement } from './aiEnhancementProvider.js'
import { createNotification } from '../utils/createNotification.js'
import { toCanonical } from './skillService.js'

const FIELD_LIMITS = {
  bio: 1200,
  headline: 120,
  title: 160,
  description: 1200,
  roleOrContribution: 160,
  summary: 280,
  tags: 6,
  skills: 20,
  interests: 20,
}
const queueByUser = new Map()
const debounceTimers = new Map()
const profileFields = new Set(['bio', 'headline', 'skills', 'interests'])

function logEnhancementFailure(userId, error) {
  if (error?.enhancementLogged) return
  console.warn(JSON.stringify({
    userId: String(userId),
    feature: 'profile_enhancement',
    status: 'failed',
    at: new Date().toISOString(),
  }))
  if (error && typeof error === 'object') error.enhancementLogged = true
}

function serializedValue(value) {
  return value == null ? '' : value
}

function hasUnsafeMarkup(value) {
  const text = Array.isArray(value) ? value.join(' ') : String(value ?? '')
  return /<[^>]*>|javascript:|<script|<\/script/i.test(text)
}

function hasUnsupportedClaims(text, evidence) {
  const content = String(text || '')
  const evidenceText = evidence.join(' ').toLowerCase()
  const numbers = content.match(/\b\d+(?:[.,]\d+)*%?\b/g) || []
  if (numbers.some((number) => !evidenceText.includes(number.toLowerCase()))) return true
  const claims = [
    /\b(?:award[- ]winning|certified|expert|professional|industry[- ]leading)\b/gi,
    /\b\d+\s+years?\b/gi,
    /\b(?:worked with|clients include|trusted by|generated|increased|grew by)\b/gi,
  ]
  return claims.some((pattern) => {
    for (const match of content.matchAll(pattern)) {
      if (!evidenceText.includes(match[0].toLowerCase())) return true
    }
    return false
  })
}

function validateValue(field, value, evidence, userSkills = []) {
  if (!Object.hasOwn(FIELD_LIMITS, field)) return { valid: false, value: null }
  if (field === 'skills' || field === 'interests' || field === 'tags') {
    const limit = FIELD_LIMITS[field]
    if (!Array.isArray(value) || value.length > limit ||
      value.some((entry) => typeof entry !== 'string' || !entry.trim() || entry.length > 80 || hasUnsafeMarkup(entry))) {
      const safeValue = typeof value === 'string' ? value : JSON.stringify(value)
      return { valid: false, value: (safeValue || String(value)).slice(0, 1200) }
    }
    if (field === 'skills') {
      const knownSkills = new Set(userSkills.map((skill) => toCanonical(skill).toLowerCase()))
      if (value.some((entry) => !knownSkills.has(toCanonical(entry).toLowerCase()))) return { valid: false, value }
    } else {
      const evidenceItems = evidence.join(' ').toLowerCase()
      if (value.some((entry) => !evidenceItems.includes(entry.trim().toLowerCase()))) return { valid: false, value }
    }
    return { valid: true, value: value.map((entry) => entry.trim()) }
  }
  if (typeof value !== 'string' || value.length > FIELD_LIMITS[field] || hasUnsafeMarkup(value)) {
    const safeValue = typeof value === 'string' ? value : JSON.stringify(value)
    return { valid: false, value: (safeValue || String(value)).slice(0, FIELD_LIMITS[field]) }
  }
  if (hasUnsupportedClaims(value, evidence)) return { valid: false, value }
  return { valid: true, value: value.trim() }
}

function parseBundle(raw) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid AI response format')
  return parsed
}

function getFieldValue(target, field) {
  const value = target?.[field]
  return value == null ? (field === 'skills' || field === 'interests' || field === 'tags' ? [] : '') : value
}

function wasRecentlyEdited(target, field) {
  const editedAt = target?.aiFieldEditedAt?.get?.(field) || target?.aiFieldEditedAt?.[field]
  return editedAt && Date.now() - new Date(editedAt).getTime() < 10 * 60 * 1000
}

async function updateSuggestionTarget(suggestion, expectedValue, nextValue, { markAiAssisted = true } = {}) {
  const isUser = suggestion.targetType === 'user'
  const model = isUser ? User : PortfolioItem
  const filter = { _id: suggestion.targetId, [suggestion.field]: expectedValue }
  if (!isUser) filter.owner = suggestion.user
  const editedAtPath = `aiFieldEditedAt.${suggestion.field}`
  filter.$or = [
    { [editedAtPath]: { $exists: false } },
    { [editedAtPath]: null },
    { [editedAtPath]: { $lte: new Date(Date.now() - 10 * 60 * 1000) } },
  ]
  const update = { $set: { [suggestion.field]: nextValue } }
  if (markAiAssisted) update.$addToSet = { aiAssistedFields: suggestion.field }
  else update.$pull = { aiAssistedFields: suggestion.field }
  return model.findOneAndUpdate(filter, update, { new: true, runValidators: true })
}

function userText(user, portfolioItems) {
  return {
    displayName: user.displayName || '',
    role: user.role || 'Creator',
    experienceLevel: user.experienceLevel || '',
    bio: user.bio || '',
    headline: user.headline || '',
    skills: user.skills || [],
    interests: user.interests || [],
    portfolioItems: portfolioItems.map((item) => ({
      id: String(item._id),
      title: item.title,
      description: item.description || '',
      roleOrContribution: item.roleOrContribution || '',
      summary: item.summary || '',
      tags: item.tags || [],
    })),
  }
}

function normalizedFieldResults(bundle, targets) {
  const items = Array.isArray(bundle.portfolioItems) ? bundle.portfolioItems : []
  const byId = new Map(items.filter((item) => typeof item?.targetId === 'string').map((item) => [item.targetId, item]))
  const results = []
  const get = (type, id, field) => {
    if (type === 'user') return bundle[field]
    return byId.get(id)?.[field]
  }
  for (const target of targets) {
    const value = get(target.targetType, target.targetId, target.field)
    if (value !== undefined && value !== null) results.push({ ...target, suggestedValue: value })
  }
  return results
}

async function applySuggestion(suggestion, status) {
  if (suggestion.targetType === 'user' && String(suggestion.targetId) !== String(suggestion.user)) {
    throw new Error('Enhancement target no longer exists')
  }
  const target = await updateSuggestionTarget(suggestion, suggestion.originalValue, suggestion.suggestedValue)
  if (!target) throw new Error('This field changed or was edited recently')
  suggestion.status = status
  suggestion.resolvedAt = new Date()
  await suggestion.save()
  return suggestion
}

export async function listSuggestions(userId, status = 'pending') {
  const allowed = ['pending', 'accepted', 'auto_applied', 'dismissed', 'reverted']
  if (!allowed.includes(status)) throw new Error('Invalid suggestion status')
  return AiSuggestion.find({ user: userId, status }).sort({ createdAt: -1 }).limit(100).lean()
}

export async function generateEnhancements(userId, { provider = requestEnhancement } = {}) {
  const user = await User.findById(userId).select(
    'displayName bio headline skills interests role connections aiEnhanceMode aiAssistedFields aiFieldEditedAt experienceLevel avatarUrl portfolioLinks profileStrength',
  )
  if (!user || user.aiEnhanceMode === 'off') return { generated: 0, skipped: true }
  const portfolioItems = await PortfolioItem.find({ owner: userId }).lean()
  const detection = detectThinProfile(user, portfolioItems)
  if (!detection.isThin) return { generated: 0, skipped: true }
  const text = userText(user, portfolioItems)
  const facts = await buildPlatformFacts(userId, user)
  const actionableFields = [...detection.thinFields]
  if (detection.profileStrength < 70) {
    const thinKeys = new Set(actionableFields.map(({ targetType, targetId, field }) => `${targetType}:${targetId}:${field}`))
    for (const field of profileFields) {
      if (getFieldValue(user, field).length > 0 && !thinKeys.has(`user:${userId}:${field}`)) {
        actionableFields.push({ targetType: 'user', targetId: String(userId), field, strengthOnly: true })
      }
    }
  }
  const thinKeys = new Set(detection.thinFields.map(({ targetType, targetId, field }) => `${targetType}:${targetId}:${field}`))
  const candidates = actionableFields.filter((target) => {
    const currentTarget = target.targetType === 'user'
      ? user
      : portfolioItems.find((item) => String(item._id) === target.targetId)
    return !wasRecentlyEdited(currentTarget, target.field)
  }).map((target) => {
    const currentTarget = target.targetType === 'user'
      ? user
      : portfolioItems.find((item) => String(item._id) === target.targetId)
    const originalValue = getFieldValue(currentTarget, target.field)
    const inputHash = hashEnhancementInput(target.targetType, target.targetId, target.field, originalValue, text, facts)
    return { ...target, originalValue, inputHash }
  })
  const freshCandidates = []
  for (const candidate of candidates) {
    const prior = await AiSuggestion.findOne({
      user: userId,
      targetId: candidate.targetId,
      field: candidate.field,
      inputHash: candidate.inputHash,
    }).select('_id')
    if (!prior) freshCandidates.push(candidate)
  }
  if (!freshCandidates.length) return { generated: 0, skipped: true }

  const runInputHash = createHash('sha256')
    .update(JSON.stringify(freshCandidates.map(({ inputHash }) => inputHash).sort()))
    .digest('hex')
  const previousRun = await AiEnhancementRun.findOne({
    user: userId,
    inputHash: runInputHash,
    status: 'completed',
  }).select('_id')
  if (previousRun) return { generated: 0, skipped: true }

  const run = await AiEnhancementRun.create({ user: userId, status: 'queued', inputHash: runInputHash })
  try {
    const raw = await provider({
      userText: text,
      verifiedPlatformFacts: facts,
      thinFields: freshCandidates.map(({ targetType, targetId, field }) => ({ targetType, targetId, field })),
    })
    let bundle
    try {
      bundle = parseBundle(raw)
    } catch {
      const invalidText = String(raw ?? '').slice(0, 1200)
      for (const candidate of freshCandidates) {
        await AiSuggestion.create({
          user: userId,
          targetType: candidate.targetType,
          targetId: candidate.targetId,
          field: candidate.field,
          originalValue: candidate.originalValue,
          suggestedValue: invalidText,
          status: 'pending',
          inputHash: candidate.inputHash,
          validationFailed: true,
        })
      }
      await AiEnhancementRun.findByIdAndUpdate(run._id, { status: 'completed' })
      return { generated: freshCandidates.length, followUpQuestions: [] }
    }
    const evidence = [
      user.bio, user.headline, ...(user.skills || []), ...(user.interests || []),
      ...text.portfolioItems.flatMap((item) => [item.title, item.description, item.roleOrContribution, item.summary, ...item.tags]),
      facts.role, ...(facts.skills || []), ...facts.projectTitlesAndPlatforms.flatMap((project) => [project.title, project.platform]),
      String(facts.projectsJoined), String(facts.projectsCompleted), String(facts.tasksCompleted),
      String(facts.connections), facts.averageRating == null ? '' : String(facts.averageRating),
    ].filter(Boolean).map(String)
    const followUpQuestions = Array.isArray(bundle.followUpQuestions)
      ? bundle.followUpQuestions.filter((question) => typeof question === 'string' && question.trim().length <= 160 && !hasUnsafeMarkup(question)).slice(0, 3)
      : []
    const generatedFields = normalizedFieldResults(bundle, freshCandidates)
    let generatedCount = 0
    const targetKeys = new Set(freshCandidates.map((candidate) => `${candidate.targetType}:${candidate.targetId}:${candidate.field}`))
    for (const result of generatedFields) {
      const key = `${result.targetType}:${result.targetId}:${result.field}`
      if (!targetKeys.has(key)) continue
      const validated = validateValue(result.field, result.suggestedValue, evidence, user.skills || [])
      if (JSON.stringify(result.originalValue) === JSON.stringify(validated.value)) continue
      const suggestion = new AiSuggestion({
        user: userId,
        targetType: result.targetType,
        targetId: result.targetId,
        field: result.field,
        originalValue: result.originalValue,
        suggestedValue: validated.value,
        status: 'pending',
        inputHash: result.inputHash,
        followUpQuestions,
        validationFailed: !validated.valid,
      })
      const isThinField = thinKeys.has(`${result.targetType}:${result.targetId}:${result.field}`)
      if (user.aiEnhanceMode === 'auto_apply' && isThinField && validated.valid) {
        const freshTarget = result.targetType === 'user'
          ? await User.findById(result.targetId)
          : await PortfolioItem.findOne({ _id: result.targetId, owner: userId })
        if (freshTarget && !wasRecentlyEdited(freshTarget, result.field) &&
          JSON.stringify(getFieldValue(freshTarget, result.field)) === JSON.stringify(result.originalValue)) {
          const updatedTarget = await updateSuggestionTarget(suggestion, result.originalValue, validated.value)
          if (updatedTarget) {
            suggestion.status = 'auto_applied'
            suggestion.resolvedAt = new Date()
          }
        }
      }
      await suggestion.save()
      generatedCount += 1
      if (suggestion.status === 'auto_applied') {
        await createNotification({
          recipient: userId,
          type: 'ai_profile_improved',
          title: `AI improved your ${result.field}`,
          body: 'Your original text is saved. Open your profile enhancements to undo this change.',
          relatedEntityType: 'AiSuggestion',
          relatedEntityId: suggestion._id,
        })
      }
    }
    await AiEnhancementRun.findByIdAndUpdate(run._id, { status: 'completed' })
    console.info(JSON.stringify({ userId: String(userId), feature: 'profile_enhancement', status: 'completed', at: new Date().toISOString() }))
    return { generated: generatedCount, followUpQuestions }
  } catch (error) {
    await AiEnhancementRun.findByIdAndUpdate(run._id, { status: 'failed' })
    logEnhancementFailure(userId, error)
    throw error
  }
}

function enqueue(userId, operation) {
  const key = String(userId)
  const prior = queueByUser.get(key) || Promise.resolve()
  const next = prior.catch(() => {}).then(operation)
  queueByUser.set(key, next)
  return next.finally(() => {
    if (queueByUser.get(key) === next) queueByUser.delete(key)
  })
}

export function queueEnhancement(userId) {
  return enqueue(userId, () => generateEnhancements(userId)).catch((error) => {
    logEnhancementFailure(userId, error)
    throw error
  })
}

export function scheduleEnhancement(userId, delayMs = 10 * 60 * 1000) {
  const key = String(userId)
  clearTimeout(debounceTimers.get(key))
  const timer = setTimeout(() => {
    debounceTimers.delete(key)
    queueEnhancement(userId).catch(() => {})
  }, delayMs)
  timer.unref?.()
  debounceTimers.set(key, timer)
}

export async function maybeQueueDashboardEnhancement(userId) {
  const pendingCount = await AiSuggestion.countDocuments({ user: userId, status: 'pending' })
  if (pendingCount > 0) return
  const latest = await AiEnhancementRun.findOne({ user: userId }).sort({ createdAt: -1 }).select('createdAt status')
  if (shouldQueueDashboardEnhancement(latest)) {
    queueEnhancement(userId).catch(() => {})
  }
}

export function shouldQueueDashboardEnhancement(latest, now = Date.now()) {
  if (!latest) return true
  const age = now - new Date(latest.createdAt).getTime()
  if (latest.status === 'queued') return age >= 10 * 60 * 1000
  return age >= 24 * 60 * 60 * 1000
}

export async function resolveSuggestion(userId, suggestionId, action) {
  if (!['accept', 'dismiss', 'revert'].includes(action)) throw new Error('Invalid suggestion action')
  const suggestion = await AiSuggestion.findOne({ _id: suggestionId, user: userId })
  if (!suggestion) return { error: 'Suggestion not found', status: 404 }
  if (action === 'dismiss') {
    if (suggestion.status !== 'pending') return { error: 'Only pending suggestions can be dismissed', status: 409 }
    suggestion.status = 'dismissed'
    suggestion.resolvedAt = new Date()
    await suggestion.save()
    return { suggestion }
  }
  if (action === 'accept') {
    if (suggestion.status !== 'pending') return { error: 'Only pending suggestions can be accepted', status: 409 }
    if (suggestion.validationFailed) return { error: 'This suggestion failed validation and cannot be applied', status: 400 }
    await applySuggestion(suggestion, 'accepted')
    return { suggestion }
  }
  if (!['accepted', 'auto_applied'].includes(suggestion.status)) {
    return { error: 'Only applied suggestions can be reverted', status: 409 }
  }
  if (suggestion.targetType === 'user' && String(suggestion.targetId) !== String(userId)) {
    return { error: 'Enhancement target no longer exists', status: 404 }
  }
  const target = await updateSuggestionTarget(
    suggestion,
    suggestion.suggestedValue,
    suggestion.originalValue,
    { markAiAssisted: false },
  )
  if (!target) return { error: 'This field has changed or was edited recently; it was not overwritten', status: 409 }
  suggestion.status = 'reverted'
  suggestion.resolvedAt = new Date()
  await suggestion.save()
  return { suggestion }
}

export async function acceptAllSuggestions(userId, suggestionIds) {
  const ids = Array.isArray(suggestionIds) ? suggestionIds.slice(0, 100) : null
  const query = { user: userId, status: 'pending', validationFailed: false }
  if (ids) query._id = { $in: ids }
  const suggestions = await AiSuggestion.find(query).sort({ createdAt: 1 })
  const applied = []
  const skipped = []
  for (const suggestion of suggestions) {
    try {
      await applySuggestion(suggestion, 'accepted')
      applied.push(suggestion)
    } catch {
      skipped.push(String(suggestion._id))
    }
  }
  return { applied, skipped }
}

export { calculateProfileStrength, detectThinProfile }
