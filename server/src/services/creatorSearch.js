import { expandSkillList, expandToAliases } from './skillService.js'

export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced']

function invalidSearchValue(message) {
  const error = new Error(message)
  error.name = 'CreatorSearchValidationError'
  return error
}

function readSingleString(value, name) {
  if (value === undefined) return ''
  if (typeof value !== 'string') throw invalidSearchValue(`${name} must be a string`)
  return value.trim()
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parseLevels(value) {
  const levels = readSingleString(value, 'experience')
    .split(',')
    .map((level) => level.trim().toLowerCase())
    .filter(Boolean)
  if (levels.some((level) => !EXPERIENCE_LEVELS.includes(level))) {
    throw invalidSearchValue(`Experience must be one or more of: ${EXPERIENCE_LEVELS.join(', ')}`)
  }
  return [...new Set(levels)]
}

function parseCharge(value, name) {
  const raw = readSingleString(value, name)
  if (!raw) return undefined
  if (!/^\d+(?:\.\d+)?$/.test(raw)) throw invalidSearchValue(`${name} must be a non-negative number`)
  const charge = Number(raw)
  if (!Number.isFinite(charge)) throw invalidSearchValue(`${name} must be a non-negative number`)
  return charge
}

export function parseSearchPagination(pageValue, limitValue) {
  const parse = (value, name, fallback, max) => {
    if (value === undefined) return fallback
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
      throw invalidSearchValue(`${name} must be a positive whole number`)
    }
    const number = Number(value)
    if (!Number.isSafeInteger(number) || number < 1) {
      throw invalidSearchValue(`${name} must be a positive whole number`)
    }
    return Math.min(number, max)
  }
  return {
    page: parse(pageValue, 'page', 1, 1000000),
    limit: parse(limitValue, 'limit', 20, 100),
  }
}

export function buildCreatorSearchFilter(query) {
  const filter = { profileVisibility: 'public', status: 'active' }
  const q = readSingleString(query.q, 'q')
  if (q.length > 100) throw invalidSearchValue('Search text must be 100 characters or fewer')
  if (q) {
    const expression = new RegExp(escapeRegex(q), 'i')
    const aliases = expandToAliases(q)
    filter.$or = [
      { displayName: expression },
      { username: expression },
      { skills: { $in: aliases } },
      { skills: expression },
    ]
  }

  const skills = readSingleString(query.skills, 'skills')
    .split(',')
    .map((skill) => skill.trim())
    .filter(Boolean)
  if (skills.length > 20 || skills.some((skill) => skill.length > 60)) {
    throw invalidSearchValue('Choose up to 20 skills, each 60 characters or fewer')
  }
  if (skills.length) filter.skills = { $in: expandSkillList(skills) }

  const levels = parseLevels(query.experience ?? query.experienceLevel)
  if (levels.length) filter.experienceLevel = { $in: levels }

  const openToWork = readSingleString(query.openToWork, 'openToWork')
  if (openToWork && !['true', 'false'].includes(openToWork.toLowerCase())) {
    throw invalidSearchValue('openToWork must be true or false')
  }
  if (openToWork) filter.openToWork = openToWork.toLowerCase() === 'true'

  const minCharge = parseCharge(query.minCharge, 'minCharge')
  const maxCharge = parseCharge(query.maxCharge, 'maxCharge')
  if (minCharge !== undefined && maxCharge !== undefined && minCharge > maxCharge) {
    throw invalidSearchValue('minCharge must be less than or equal to maxCharge')
  }
  const task = readSingleString(query.task, 'task')
  if (task.length > 60) throw invalidSearchValue('Task must be 60 characters or fewer')

  if (task || minCharge !== undefined || maxCharge !== undefined) {
    const elemMatch = {}
    if (task) elemMatch.taskName = { $regex: `^${escapeRegex(task)}$`, $options: 'i' }
    const rangeCriteria = []
    if (maxCharge !== undefined) {
      rangeCriteria.push({
        $or: [
          { minCharge: { $lte: maxCharge } },
          { minCharge: { $exists: false }, charge: { $lte: maxCharge } },
        ],
      })
    }
    if (minCharge !== undefined) {
      rangeCriteria.push({
        $or: [
          { maxCharge: { $gte: minCharge } },
          { maxCharge: { $exists: false }, charge: { $gte: minCharge } },
        ],
      })
    }
    if (rangeCriteria.length) elemMatch.$and = rangeCriteria
    filter.taskCharges = { $elemMatch: elemMatch }
  }
  return filter
}
