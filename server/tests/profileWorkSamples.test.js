import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createServer } from 'node:http'

const previousJwtSecret = process.env.JWT_SECRET
process.env.JWT_SECRET = 'work-sample-tests-only'

const mongoose = await import('mongoose')
const express = (await import('express')).default
const jwt = (await import('jsonwebtoken')).default
const User = (await import('../src/models/User.js')).default
const WorkSample = (await import('../src/models/WorkSample.js')).default
const { PortfolioItem, Session } = await import('../src/models/index.js')
const workSampleRouter = (await import('../src/routes/workSamples.js')).default
const userRouter = (await import('../src/routes/users.js')).default
const { buildCreatorSearchFilter } = await import('../src/services/creatorSearch.js')
const { normalizeTaskCharges } = await import('../src/services/profileValidation.js')
const { validateWorkSampleFile } = await import('../src/services/workSampleValidation.js')

describe('Profile task charges and work samples', () => {
  it('validates task charge ranges, units, and non-negative amounts', () => {
    const legacyUser = new User({
      displayName: 'Legacy Creator',
      username: 'legacy_charge',
      email: 'legacy@example.com',
      passwordHash: 'not-a-real-hash',
    })
    assert.deepEqual(legacyUser.taskCharges, [])

    const user = new User({
      displayName: 'Creator',
      username: 'charge_validation',
      email: 'charge@example.com',
      passwordHash: 'not-a-real-hash',
      taskCharges: [{ taskName: '  Video Editing  ', minCharge: 500, maxCharge: 1000 }],
    })
    assert.equal(user.validateSync(), undefined)
    assert.equal(user.taskCharges[0].taskName, 'Video Editing')
    assert.equal(user.taskCharges[0].minCharge, 500)
    assert.equal(user.taskCharges[0].maxCharge, 1000)
    assert.equal(user.taskCharges[0].currency, 'INR')
    assert.equal(user.taskCharges[0].unit, 'per task')
    assert.deepEqual(normalizeTaskCharges([{ taskName: 'Editing', charge: 500 }])[0], {
      taskName: 'Editing',
      minCharge: 500,
      maxCharge: 500,
      currency: 'INR',
      unit: 'per task',
    })

    const invalidAmount = new User({
      displayName: 'Creator',
      username: 'negative_charge',
      email: 'negative@example.com',
      passwordHash: 'not-a-real-hash',
      taskCharges: [{ taskName: 'Editing', minCharge: -1, maxCharge: 1 }],
    })
    assert.ok(invalidAmount.validateSync().errors['taskCharges.0.minCharge'])
    assert.throws(
      () => normalizeTaskCharges([{ taskName: 'Editing', minCharge: -1, maxCharge: 1 }]),
      { name: 'ProfileValidationError', message: /non-negative/ }
    )
    assert.throws(
      () => normalizeTaskCharges([{ taskName: 'Editing', minCharge: true, maxCharge: 1 }]),
      { name: 'ProfileValidationError', message: /non-negative/ }
    )
    assert.throws(
      () => normalizeTaskCharges([{ taskName: 'Editing', minCharge: 1000, maxCharge: 500 }]),
      { name: 'ProfileValidationError', message: /minimum charge must be less than or equal to maximum/i }
    )
  })

  it('rejects duplicate task charges case-insensitively', () => {
    const user = new User({
      displayName: 'Creator',
      username: 'duplicate_charge',
      email: 'duplicate@example.com',
      passwordHash: 'not-a-real-hash',
      taskCharges: [
        { taskName: 'Video Editing', minCharge: 10, maxCharge: 20 },
        { taskName: ' video editing ', minCharge: 20, maxCharge: 30 },
      ],
    })
    assert.ok(user.validateSync().errors.taskCharges)

    assert.throws(
      () => normalizeTaskCharges([
        { taskName: 'Video Editing', minCharge: 10, maxCharge: 20 },
        { taskName: ' video editing ', minCharge: 20, maxCharge: 30 },
      ]),
      { name: 'ProfileValidationError', message: /duplicate tasks/i }
    )
  })

  it('builds a safe combined experience and task charge filter', () => {
    const filter = buildCreatorSearchFilter({
      experience: 'beginner,advanced',
      minCharge: '1000',
      maxCharge: '5000',
      task: 'Video Editing',
      openToWork: 'true',
    })

    assert.deepEqual(filter.experienceLevel, { $in: ['beginner', 'advanced'] })
    assert.equal(filter.openToWork, true)
    assert.deepEqual(filter.taskCharges.$elemMatch.taskName, { $regex: '^Video Editing$', $options: 'i' })
    assert.deepEqual(filter.taskCharges.$elemMatch.$and, [
      { $or: [{ minCharge: { $lte: 5000 } }, { minCharge: { $exists: false }, charge: { $lte: 5000 } }] },
      { $or: [{ maxCharge: { $gte: 1000 } }, { maxCharge: { $exists: false }, charge: { $gte: 1000 } }] },
    ])
    assert.throws(
      () => buildCreatorSearchFilter({ minCharge: '10', maxCharge: '1' }),
      { name: 'CreatorSearchValidationError' }
    )
    assert.throws(
      () => buildCreatorSearchFilter({ experience: 'expert' }),
      { name: 'CreatorSearchValidationError' }
    )
  })

  it('rejects unsupported, mismatched, and oversized sample files', () => {
    assert.throws(
      () => validateWorkSampleFile('image', {
        buffer: Buffer.from('not an image'),
        mimetype: 'application/x-executable',
        size: 12,
      }),
      /does not match image/
    )
    assert.throws(
      () => validateWorkSampleFile('document', {
        buffer: Buffer.from('%PDF-1.7'),
        mimetype: 'application/pdf',
        size: 10 * 1024 * 1024 + 1,
      }),
      /no larger than 10 MB/
    )
    assert.throws(
      () => validateWorkSampleFile('document', {
        buffer: Buffer.from('not a PDF'),
        mimetype: 'application/pdf',
        size: 9,
      }),
      /contents do not match/
    )
  })
})

describe('Work sample owner authorization', () => {
  const ownerId = new mongoose.Types.ObjectId()
  const otherId = new mongoose.Types.ObjectId()
  const sampleId = new mongoose.Types.ObjectId()
  const originalFindById = User.findById
  const originalFindOne = User.findOne
  const originalPortfolioFind = PortfolioItem.find
  const originalSessionFindOneAndUpdate = Session.findOneAndUpdate
  const originalSampleFindById = WorkSample.findById
  let server
  let baseUrl
  let deletionAttempted
  let token

  before(async () => {
    User.findById = (id) => ({
      select: async () => String(id) === String(ownerId)
        ? { _id: ownerId, status: 'active', mustChangePassword: false }
        : null,
    })
    User.findOne = () => ({
      select: async () => ({
        _id: ownerId,
        username: 'profile_owner',
        displayName: 'Profile Owner',
        portfolioLinks: ['https://portfolio.example'],
      }),
    })
    PortfolioItem.find = (filter) => {
      assert.deepEqual(filter, { owner: ownerId, visibility: 'public' })
      return {
        select: () => ({
          lean: async () => [{
            _id: new mongoose.Types.ObjectId(),
            title: 'Public portfolio item',
            externalUrl: 'https://work.example',
          }],
        }),
      }
    }
    Session.findOneAndUpdate = () => ({ select: async () => ({ _id: new mongoose.Types.ObjectId() }) })
    WorkSample.findById = async () => ({
      owner: otherId,
      deleteOne: async () => { deletionAttempted = true },
    })

    token = jwt.sign({ id: ownerId, jti: 'work-sample-test-session' }, process.env.JWT_SECRET)
    const app = express()
    app.use('/users', workSampleRouter)
    app.use('/users', userRouter)
    server = createServer(app)
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })

  after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    User.findById = originalFindById
    User.findOne = originalFindOne
    PortfolioItem.find = originalPortfolioFind
    Session.findOneAndUpdate = originalSessionFindOneAndUpdate
    WorkSample.findById = originalSampleFindById
    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousJwtSecret
  })

  it('prevents a non-owner from deleting a work sample', async () => {
    deletionAttempted = false
    const response = await fetch(`${baseUrl}/users/me/samples/${sampleId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    const body = await response.json()

    assert.equal(response.status, 403)
    assert.equal(body.message, 'Forbidden')
    assert.equal(deletionAttempted, false)
  })

  it('returns public portfolio items with a public member profile', async () => {
    const response = await fetch(`${baseUrl}/users/profile_owner`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.user.username, 'profile_owner')
    assert.equal(body.portfolioItems.length, 1)
    assert.equal(body.portfolioItems[0].title, 'Public portfolio item')
  })
})
