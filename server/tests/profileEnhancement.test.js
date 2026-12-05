import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'

const mongoose = await import('mongoose')
const User = (await import('../src/models/User.js')).default
const Project = (await import('../src/models/Project.js')).default
const { AiEnhancementRun, AiSuggestion, Feedback, Notification, PortfolioItem, Task } = await import('../src/models/index.js')
const {
  buildPlatformFacts,
  calculateProfileStrength,
  detectThinProfile,
} = await import('../src/services/profileEnhancement.js')
const { generateEnhancements } = await import('../src/services/aiEnhancementService.js')
const { shouldQueueDashboardEnhancement } = await import('../src/services/aiEnhancementService.js')
const { requestEnhancement } = await import('../src/services/aiEnhancementProvider.js')
const { buildLocalEnhancement } = await import('../src/services/localProfileEnhancer.js')

const userId = new mongoose.Types.ObjectId()
const original = {
  userFindById: User.findById,
  userFindOneAndUpdate: User.findOneAndUpdate,
  userSave: User.prototype.save,
  projectFind: Project.find,
  taskCount: Task.countDocuments,
  feedbackAggregate: Feedback.aggregate,
  portfolioFind: PortfolioItem.find,
  portfolioFindOne: PortfolioItem.findOne,
  portfolioFindOneAndUpdate: PortfolioItem.findOneAndUpdate,
  suggestionFindOne: AiSuggestion.findOne,
  suggestionCreate: AiSuggestion.create,
  suggestionSave: AiSuggestion.prototype.save,
  notificationCreate: Notification.create,
  runCount: AiEnhancementRun.countDocuments,
  runFindOne: AiEnhancementRun.findOne,
  runCreate: AiEnhancementRun.create,
  runUpdate: AiEnhancementRun.findByIdAndUpdate,
  fetch: globalThis.fetch,
  apiKey: process.env.OPENAI_API_KEY,
  enhancementProvider: process.env.AI_ENHANCEMENT_PROVIDER,
  enhancementApiKey: process.env.AI_ENHANCEMENT_API_KEY,
}

let profile
let savedSuggestions
let runLogs
let isPriorSuggestion
let dailyRunCount
let profileSaveCount
let projectFixtures
let completedTasks
let ratingFixtures

function makeProfile(mode = 'suggest') {
  return {
    _id: userId,
    displayName: 'Creator',
    role: 'Creator',
    bio: 'i make videos and edit them. looking for people to work with.',
    headline: '',
    skills: [],
    interests: [],
    connections: [],
    portfolioLinks: [],
    experienceLevel: 'beginner',
    avatarUrl: null,
    aiEnhanceMode: mode,
    aiAssistedFields: [],
    aiFieldEditedAt: new Map(),
    select: async () => profile,
    async save() { profileSaveCount += 1 },
  }
}

const goodBundle = {
  bio: 'I make and edit videos, and I’m looking to collaborate with other creators.',
  headline: 'Video creator and editor',
  skills: [],
  interests: [],
  portfolioItems: [],
  followUpQuestions: ['Which editing tools do you use?'],
}

before(() => {
  User.findById = () => profile
  User.findOneAndUpdate = async (filter, update) => {
    const field = Object.keys(update.$set || {})[0]
    if (JSON.stringify(profile[field]) !== JSON.stringify(filter[field])) return null
    profile[field] = update.$set[field]
    if (update.$addToSet) profile.aiAssistedFields.push(update.$addToSet.aiAssistedFields)
    if (update.$pull) profile.aiAssistedFields = profile.aiAssistedFields.filter((item) => item !== update.$pull.aiAssistedFields)
    return profile
  }
  User.prototype.save = async function saveUser() { profileSaveCount += 1; return this }
  Project.find = () => ({ select() { return this }, lean: async () => projectFixtures })
  Task.countDocuments = async () => completedTasks
  Feedback.aggregate = async () => ratingFixtures
  PortfolioItem.find = () => ({ lean: async () => [] })
  PortfolioItem.findOne = async () => null
  PortfolioItem.findOneAndUpdate = async () => null
  AiSuggestion.findOne = (query) => ({ select: async () => isPriorSuggestion(query) ? { _id: new mongoose.Types.ObjectId() } : null })
  AiSuggestion.create = async (suggestion) => {
    const saved = { ...suggestion, _id: new mongoose.Types.ObjectId() }
    savedSuggestions.push(saved)
    return saved
  }
  AiSuggestion.prototype.save = async function saveSuggestion() { savedSuggestions.push(this); return this }
  Notification.create = async () => ({})
  AiEnhancementRun.countDocuments = async () => dailyRunCount
  AiEnhancementRun.findOne = () => ({
    sort() { return this },
    select: async () => null,
  })
  AiEnhancementRun.create = async (run) => {
    const saved = { ...run, _id: new mongoose.Types.ObjectId(), createdAt: new Date() }
    runLogs.push(saved)
    return saved
  }
  AiEnhancementRun.findByIdAndUpdate = async (id, updates) => {
    Object.assign(runLogs.find((run) => String(run._id) === String(id)), updates)
  }
})

test('malformed provider output is stored as a non-applicable pending suggestion', async () => {
  const result = await generateEnhancements(userId, { provider: async () => '<script>alert(1)</script>' })
  assert.ok(result.generated > 0)
  assert.ok(savedSuggestions.every((suggestion) => suggestion.validationFailed && suggestion.status === 'pending'))
})

beforeEach(() => {
  profile = makeProfile()
  savedSuggestions = []
  runLogs = []
  isPriorSuggestion = () => false
  dailyRunCount = 0
  profileSaveCount = 0
  projectFixtures = []
  completedTasks = 0
  ratingFixtures = []
})

after(() => {
  User.findById = original.userFindById
  User.findOneAndUpdate = original.userFindOneAndUpdate
  User.prototype.save = original.userSave
  Project.find = original.projectFind
  Task.countDocuments = original.taskCount
  Feedback.aggregate = original.feedbackAggregate
  PortfolioItem.find = original.portfolioFind
  PortfolioItem.findOne = original.portfolioFindOne
  PortfolioItem.findOneAndUpdate = original.portfolioFindOneAndUpdate
  AiSuggestion.findOne = original.suggestionFindOne
  AiSuggestion.create = original.suggestionCreate
  AiSuggestion.prototype.save = original.suggestionSave
  Notification.create = original.notificationCreate
  AiEnhancementRun.countDocuments = original.runCount
  AiEnhancementRun.findOne = original.runFindOne
  AiEnhancementRun.create = original.runCreate
  AiEnhancementRun.findByIdAndUpdate = original.runUpdate
  globalThis.fetch = original.fetch
  if (original.apiKey === undefined) delete process.env.OPENAI_API_KEY
  else process.env.OPENAI_API_KEY = original.apiKey
  if (original.enhancementProvider === undefined) delete process.env.AI_ENHANCEMENT_PROVIDER
  else process.env.AI_ENHANCEMENT_PROVIDER = original.enhancementProvider
  if (original.enhancementApiKey === undefined) delete process.env.AI_ENHANCEMENT_API_KEY
  else process.env.AI_ENHANCEMENT_API_KEY = original.enhancementApiKey
})

test('thin detector flags short bios, missing headlines, skills/interests, and thin portfolio fields', () => {
  const portfolio = [{ _id: new mongoose.Types.ObjectId(), description: 'Short', summary: '', tags: [] }]
  const result = detectThinProfile(profile, portfolio)
  assert.equal(result.isThin, true)
  assert.ok(result.thinFields.some((field) => field.field === 'bio'))
  assert.ok(result.thinFields.some((field) => field.field === 'headline'))
  assert.ok(result.thinFields.some((field) => field.field === 'skills'))
  assert.ok(result.thinFields.some((field) => field.field === 'interests'))
  assert.ok(result.thinFields.some((field) => field.field === 'description'))
  assert.ok(result.thinFields.some((field) => field.field === 'summary'))
  assert.ok(result.thinFields.some((field) => field.field === 'tags'))
})

test('strong profiles are not thin', () => {
  const strong = {
    displayName: 'Creator',
    bio: 'A creator bio long enough to explain my work, goals, and the kinds of projects I enjoy.',
    headline: 'Video editor and creator',
    skills: ['Editing', 'Research', 'Writing'],
    interests: ['Education'],
    experienceLevel: 'intermediate',
    avatarUrl: '/avatar.png',
    portfolioLinks: ['https://example.test'],
    connections: [new mongoose.Types.ObjectId()],
  }
  const portfolio = [{
    description: 'A detailed portfolio description that explains the contribution made.',
    summary: 'A summary',
    tags: ['editing'],
  }]
  assert.equal(calculateProfileStrength(strong, portfolio), 100)
  assert.equal(detectThinProfile(strong, portfolio).isThin, false)
})

test('profileStrength below 70 independently marks a profile as thin', () => {
  const partial = {
    displayName: 'Creator',
    bio: 'A creator bio long enough to explain my work, goals, and the kinds of projects I enjoy.',
    headline: 'Video editor and creator',
    skills: ['Editing', 'Research', 'Writing'],
    interests: ['Education'],
    experienceLevel: 'beginner',
    avatarUrl: null,
    portfolioLinks: [],
    connections: [],
  }
  const detected = detectThinProfile(partial, [])
  assert.equal(detected.profileStrength, 60)
  assert.equal(detected.isThin, true)
  assert.equal(detected.thinFields.length, 0)
})

test('new users default to suggest mode and off mode skips provider calls', async () => {
  const newUser = new User({ displayName: 'New Creator', username: 'new_creator', email: 'new@example.test', passwordHash: 'hash' })
  assert.equal(newUser.aiEnhanceMode, 'suggest')
  profile = makeProfile('off')
  let providerCalled = false
  const result = await generateEnhancements(userId, { provider: async () => { providerCalled = true; return goodBundle } })
  assert.equal(result.skipped, true)
  assert.equal(providerCalled, false)
})

test('platform facts contain verified aggregate counts and public project details only', async () => {
  profile.connections = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()]
  projectFixtures = [
    { title: 'Public Project', platform: 'youtube', status: 'completed', visibility: 'public' },
    { title: 'Private Project', platform: 'podcast', status: 'in_progress', visibility: 'private' },
  ]
  completedTasks = 3
  ratingFixtures = [{ average: 4.25 }]
  const facts = await buildPlatformFacts(userId, profile)
  assert.equal(facts.projectsJoined, 2)
  assert.equal(facts.projectsCompleted, 1)
  assert.deepEqual(facts.projectTitlesAndPlatforms, [{ title: 'Public Project', platform: 'youtube' }])
  assert.equal(facts.tasksCompleted, 3)
  assert.equal(facts.averageRating, 4.25)
  assert.equal(facts.connections, 2)
})

test('suggest mode stores suggestions but never writes profile fields', async () => {
  const result = await generateEnhancements(userId, { provider: async () => goodBundle })
  assert.equal(result.generated, 2)
  assert.equal(profileSaveCount, 0)
  assert.equal(profile.bio, 'i make videos and edit them. looking for people to work with.')
  assert.equal(savedSuggestions.length, 2)
  assert.ok(savedSuggestions.every((suggestion) => suggestion.status === 'pending'))
  assert.deepEqual(savedSuggestions[0].followUpQuestions, ['Which editing tools do you use?'])
})

test('auto_apply updates only validated thin fields and retains original values', async () => {
  profile = makeProfile('auto_apply')
  await generateEnhancements(userId, { provider: async () => goodBundle })
  assert.equal(profile.bio, goodBundle.bio)
  assert.equal(profile.headline, goodBundle.headline)
  assert.deepEqual(profile.aiAssistedFields.sort(), ['bio', 'headline'])
  assert.equal(savedSuggestions.length, 2)
  assert.ok(savedSuggestions.every((suggestion) => suggestion.status === 'auto_applied'))
  assert.equal(savedSuggestions.find((suggestion) => suggestion.field === 'bio').originalValue,
    'i make videos and edit them. looking for people to work with.')
})

test('recently edited fields are not sent for enhancement', async () => {
  profile.aiFieldEditedAt.set('bio', new Date())
  let request
  await generateEnhancements(userId, { provider: async (input) => { request = input; return goodBundle } })
  assert.ok(!request.thinFields.some((field) => field.field === 'bio'))
})

test('auto_apply skips a field edited within the cooldown window', async () => {
  profile = makeProfile('auto_apply')
  profile.aiFieldEditedAt.set('bio', new Date())
  await generateEnhancements(userId, { provider: async () => goodBundle })
  assert.equal(profile.bio, 'i make videos and edit them. looking for people to work with.')
  assert.ok(!savedSuggestions.some((suggestion) => suggestion.field === 'bio' && suggestion.status === 'auto_applied'))
})

test('unsupported factual claims are stored pending and are never auto-applied', async () => {
  profile = makeProfile('auto_apply')
  await generateEnhancements(userId, { provider: async () => ({
    ...goodBundle,
    bio: 'Award-winning creator with 10 years of experience.',
  }) })
  const suggestion = savedSuggestions.find((item) => item.field === 'bio')
  assert.ok(suggestion)
  assert.equal(suggestion.validationFailed, true)
  assert.equal(suggestion.status, 'pending')
  assert.equal(profile.bio, 'i make videos and edit them. looking for people to work with.')
})

test('dismissed input hashes are not repeated and old run records do not impose a daily cap', async () => {
  isPriorSuggestion = () => true
  let providerCalled = false
  const skipped = await generateEnhancements(userId, { provider: async () => { providerCalled = true; return goodBundle } })
  assert.equal(skipped.skipped, true)
  assert.equal(providerCalled, false)

  isPriorSuggestion = () => false
  dailyRunCount = 1000
  const generated = await generateEnhancements(userId, { provider: async () => goodBundle })
  assert.equal(generated.generated, 2)
})

test('stale queued runs can be retried while recent queued runs remain debounced', () => {
  const now = Date.now()
  assert.equal(shouldQueueDashboardEnhancement(null, now), true)
  assert.equal(shouldQueueDashboardEnhancement({ status: 'queued', createdAt: new Date(now - 60_000) }, now), false)
  assert.equal(shouldQueueDashboardEnhancement({ status: 'queued', createdAt: new Date(now - 11 * 60_000) }, now), true)
  assert.equal(shouldQueueDashboardEnhancement({ status: 'failed', createdAt: new Date(now - 60_000) }, now), false)
})

test('local enhancer does not invent profile claims', () => {
  const suggestion = buildLocalEnhancement({
    userText: {
      displayName: 'Avery',
      role: 'Creator',
      experienceLevel: 'beginner',
      headline: '',
      skills: ['Video Editor', 'Graphic Designer', 'Video Editing'],
      interests: ['travel'],
      portfolioItems: [],
    },
    verifiedPlatformFacts: { projectsCompleted: 2 },
    thinFields: [
      { targetType: 'user', targetId: String(userId), field: 'bio' },
      { targetType: 'user', targetId: String(userId), field: 'headline' },
      { targetType: 'user', targetId: String(userId), field: 'skills' },
    ],
  })
  assert.match(suggestion.bio, /Avery/)
  assert.match(suggestion.bio, /2 projects/)
  assert.doesNotMatch(suggestion.bio, /award-winning|clients include|10 years|increased/i)
  assert.equal(suggestion.headline, 'Video Editing and Graphic Design creator')
  assert.deepEqual(suggestion.skills, ['Video Editing', 'Graphic Design'])
  assert.ok(suggestion.followUpQuestions.some((question) => question.includes('Motion Graphics')))
})

test('local enhancer handles empty profiles without adding unsupported facts', () => {
  const suggestion = buildLocalEnhancement({
    userText: { displayName: '', skills: [], interests: [], portfolioItems: [] },
    verifiedPlatformFacts: { projectsCompleted: 0 },
    thinFields: [
      { targetType: 'user', targetId: String(userId), field: 'bio' },
      { targetType: 'user', targetId: String(userId), field: 'headline' },
      { targetType: 'user', targetId: String(userId), field: 'skills' },
      { targetType: 'user', targetId: String(userId), field: 'interests' },
    ],
  })
  assert.ok(suggestion.bio)
  assert.equal(suggestion.headline, 'Content creator')
  assert.deepEqual(suggestion.skills, [])
  assert.deepEqual(suggestion.interests, [])
  assert.ok(suggestion.followUpQuestions.length > 0)
  assert.doesNotMatch(suggestion.bio, /\b\d+\b|award|client|expert/i)
})

test('optional provider quota errors fall back to local suggestions', async () => {
  process.env.AI_ENHANCEMENT_PROVIDER = 'groq'
  process.env.AI_ENHANCEMENT_API_KEY = 'test-key'
  const result = await requestEnhancement({
    userText: { displayName: 'Avery', role: 'Creator', skills: ['Video Editor'] },
    verifiedPlatformFacts: {},
    thinFields: [{ targetType: 'user', targetId: String(userId), field: 'headline' }],
  }, {
    fetcher: async () => ({ ok: false, status: 429 }),
  })
  assert.equal(result.headline, 'Video Editing creator')
})

test('optional provider malformed JSON falls back to local suggestions', async () => {
  process.env.AI_ENHANCEMENT_PROVIDER = 'groq'
  process.env.AI_ENHANCEMENT_API_KEY = 'test-key'
  const result = await requestEnhancement({
    userText: { displayName: 'Avery', role: 'Creator', skills: ['Video Editor'] },
    verifiedPlatformFacts: {},
    thinFields: [{ targetType: 'user', targetId: String(userId), field: 'headline' }],
  }, {
    fetcher: async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'not json' } }] }),
    }),
  })
  assert.equal(result.headline, 'Video Editing creator')
})

test('suggestion lookup is scoped to the authenticated user', async () => {
  const { resolveSuggestion } = await import('../src/services/aiEnhancementService.js')
  let scopedUser
  AiSuggestion.findOne = async (query) => {
    scopedUser = query.user
    return null
  }
  const outsiderId = new mongoose.Types.ObjectId()
  const result = await resolveSuggestion(outsiderId, new mongoose.Types.ObjectId(), 'dismiss')
  assert.equal(String(scopedUser), String(outsiderId))
  assert.equal(result.status, 404)
})

test('reverting an applied suggestion restores its saved original value', async () => {
  const { resolveSuggestion } = await import('../src/services/aiEnhancementService.js')
  profile.bio = goodBundle.bio
  profile.aiAssistedFields = ['bio']
  const suggestion = {
    _id: new mongoose.Types.ObjectId(),
    user: userId,
    targetType: 'user',
    targetId: userId,
    field: 'bio',
    originalValue: 'i make videos and edit them. looking for people to work with.',
    suggestedValue: goodBundle.bio,
    status: 'accepted',
    async save() {},
  }
  AiSuggestion.findOne = async () => suggestion
  const result = await resolveSuggestion(userId, suggestion._id, 'revert')
  assert.equal(result.suggestion.status, 'reverted')
  assert.equal(profile.bio, suggestion.originalValue)
  assert.deepEqual(profile.aiAssistedFields, [])
})

test('provider uses the local enhancer with an empty provider configuration', async () => {
  delete process.env.OPENAI_API_KEY
  delete process.env.AI_ENHANCEMENT_API_KEY
  process.env.AI_ENHANCEMENT_PROVIDER = 'local'
  delete process.env.OPENAI_API_KEY
  const result = await requestEnhancement({
    userText: { displayName: 'Avery', role: 'Creator', skills: ['Video Editor'] },
    verifiedPlatformFacts: {},
    thinFields: [{ targetType: 'user', targetId: String(userId), field: 'headline' }],
  })
  assert.equal(result.headline, 'Video Editing creator')
})
