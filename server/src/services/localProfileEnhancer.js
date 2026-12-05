import { deduplicateSkills, toCanonical, relatedSkillsFor } from './skillService.js'

function cleanText(value) {
  return String(value || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\bjavascript\s*:/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function tidyText(value) {
  const text = cleanText(value)
  if (!text) return ''
  const capitalized = text[0].toLocaleUpperCase() + text.slice(1)
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`
}

function tidyTitle(value) {
  const text = cleanText(value).replace(/\s+/g, ' ')
  return text ? text[0].toLocaleUpperCase() + text.slice(1) : ''
}

function normalizeLabels(values, { skills = false } = {}) {
  const normalized = values
    .filter((value) => typeof value === 'string')
    .map((value) => {
      const cleanValue = cleanText(value)
      if (!cleanValue) return ''
      if (skills) return toCanonical(cleanValue)
      return cleanValue.replace(/\b[a-z]/g, (letter) => letter.toLocaleUpperCase())
    })
    .filter(Boolean)

  return skills
    ? deduplicateSkills(normalized)
    : [...new Map(normalized.map((value) => [value.toLocaleLowerCase(), value])).values()]
}

function bioSuggestion(user, facts) {
  const name = cleanText(user.displayName) || 'This creator'
  const experience = cleanText(user.experienceLevel).toLocaleLowerCase()
  const role = cleanText(user.role) || 'creator'
  const skills = normalizeLabels(user.skills || [], { skills: true }).slice(0, 3)
  const interests = normalizeLabels(user.interests || []).slice(0, 3)
  const headline = cleanText(user.headline)
  const completedProjects = Number(facts.projectsCompleted) || 0

  const level = ['beginner', 'intermediate', 'advanced'].includes(experience)
    ? `${experience}-level `
    : ''
  const focus = skills.length ? ` focused on ${skills.join(' and ')}` : ''
  const sentences = [`${name} is a ${level}${role.toLocaleLowerCase()}${focus}.`]

  if (interests.length) {
    sentences.push(`Their interests include ${interests.join(', ')}.`)
  } else if (headline) {
    sentences.push(`Their profile describes a focus on ${headline}.`)
  } else {
    sentences.push('Their profile can include more details about their creative interests and work.')
  }

  if (completedProjects > 0) {
    sentences.push(`They have completed ${completedProjects} ${completedProjects === 1 ? 'project' : 'projects'} on CreatorCollab.`)
  }
  return sentences.slice(0, 3).join(' ')
}

function relatedSkillQuestions(skills) {
  const related = [...new Set(skills.flatMap((skill) => relatedSkillsFor(skill)))]
    .filter((skill) => !skills.some((existing) => toCanonical(existing) === skill))
  return related.slice(0, 2).map((skill) => `Would you like to add ${skill} to your skills?`)
}

function portfolioSuggestion(item, field) {
  if (field === 'title') return tidyTitle(item.title) || undefined
  if (field === 'description') {
    const description = tidyText(item.description)
    return description ? `What I did: ${description}` : undefined
  }
  if (field === 'summary') {
    const description = cleanText(item.description)
    if (!description) return undefined
    const firstSentence = description.match(/^.{1,260}?(?:[.!?](?=\s|$)|$)/)?.[0]
    return firstSentence ? tidyText(firstSentence) : undefined
  }
  if (field === 'tags') return normalizeLabels(item.tags || [], { skills: true })
  return undefined
}

export function buildLocalEnhancement(input = {}) {
  const user = input.userText || {}
  const facts = input.verifiedPlatformFacts || {}
  const thinFields = Array.isArray(input.thinFields) ? input.thinFields : []
  const result = { portfolioItems: [], followUpQuestions: [] }
  const skills = normalizeLabels(user.skills || [], { skills: true })
  const interests = normalizeLabels(user.interests || [])
  const questions = []

  for (const target of thinFields) {
    if (target.targetType === 'user') {
      if (target.field === 'bio') result.bio = bioSuggestion(user, facts)
      if (target.field === 'headline') {
        result.headline = skills.length > 1
          ? `${skills[0]} and ${skills[1]} creator`
          : skills.length === 1
            ? `${skills[0]} creator`
            : 'Content creator'
      }
      if (target.field === 'skills') result.skills = skills
      if (target.field === 'interests') result.interests = interests
      continue
    }

    if (target.targetType !== 'portfolioItem') continue
    const item = (user.portfolioItems || []).find(({ id }) => String(id) === String(target.targetId))
    if (!item) continue
    const value = portfolioSuggestion(item, target.field)
    if (value !== undefined) {
      let output = result.portfolioItems.find(({ targetId }) => targetId === String(target.targetId))
      if (!output) {
        output = { targetId: String(target.targetId) }
        result.portfolioItems.push(output)
      }
      output[target.field] = value
    }
    if (target.field === 'description') {
      questions.push('Which tools did you use, and what result did the work achieve?')
    }
  }

  if (thinFields.some(({ field }) => field === 'skills') && skills.length) {
    questions.push(...relatedSkillQuestions(skills))
  }
  if (thinFields.some(({ field }) => field === 'interests') && !interests.length) {
    questions.push('Which creative topics or audiences are you most interested in?')
  }
  if (thinFields.some(({ field }) => field === 'bio') && !user.headline && !skills.length && !interests.length) {
    questions.push('What kind of content do you create, and what would you like collaborators to know?')
  }

  result.followUpQuestions = [...new Set(questions)].slice(0, 3)
  return result
}
