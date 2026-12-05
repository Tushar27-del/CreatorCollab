import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'node:http'

const previousJwtSecret = process.env.JWT_SECRET
process.env.JWT_SECRET = 'deliverable-tests-only'
process.env.NODE_ENV = 'test'

const mongoose = await import('mongoose')
const express = (await import('express')).default
const jwt = (await import('jsonwebtoken')).default
const User = (await import('../src/models/User.js')).default
const Project = (await import('../src/models/Project.js')).default
const Deliverable = (await import('../src/models/Deliverable.js')).default
const WorkSample = (await import('../src/models/WorkSample.js')).default
const { Video } = await import('../src/models/index.js')
const projectRouter = (await import('../src/routes/projects.js')).default
const workSampleRouter = (await import('../src/routes/workSamples.js')).default
const { validateWorkSampleFile } = await import('../src/services/workSampleValidation.js')

const memberId = new mongoose.Types.ObjectId()
const ownerId = new mongoose.Types.ObjectId()
const outsiderId = new mongoose.Types.ObjectId()
const projectId = new mongoose.Types.ObjectId()
const sampleProject = {
  _id: projectId,
  owner: ownerId,
  members: [{ user: memberId }],
}

const originals = {
  userFindById: User.findById,
  projectFindById: Project.findById,
  deliverableFind: Deliverable.find,
  deliverableFindOne: Deliverable.findOne,
  workSampleCount: WorkSample.countDocuments,
  workSampleCreate: WorkSample.create,
  videoFind: Video.find,
}

let server
let baseUrl
let reviewSaved
let token

before(async () => {
  User.findById = (id) => ({
    select: async () => [memberId, ownerId, outsiderId].some((userId) => String(id) === String(userId)) ? {
      _id: id,
      displayName: String(id) === String(ownerId) ? 'Owner' : 'Member',
      displayName: 'Member',
      status: 'active',
      mustChangePassword: false,
    } : null,
  })
  Project.findById = async () => sampleProject
  Deliverable.find = () => ({
    populate() { return this },
    sort() { return this },
    lean: async () => [],
  })
  Deliverable.findOne = async () => ({
    submittedBy: memberId,
    status: 'submitted',
    ownerFeedback: '',
    save: async () => { reviewSaved = true },
    populate: async () => {},
  })
  Video.find = () => ({
    populate() { return this },
    sort() { return this },
    lean: async () => [{
        _id: new mongoose.Types.ObjectId(),
        project: projectId,
        uploader: { _id: memberId, displayName: 'Member' },
        title: 'Old video',
        videoUrl: '/uploads/videos/old.mp4',
        mimeType: 'video/mp4',
        createdAt: new Date('2025-01-01T00:00:00Z'),
      }],
  })
  WorkSample.countDocuments = async () => 10
  WorkSample.create = async () => { throw new Error('Sample limit was not enforced') }

  token = jwt.sign({ id: String(memberId) }, process.env.JWT_SECRET)
  const app = express()
  app.use(express.json())
  app.use('/projects', projectRouter)
  app.use('/users', workSampleRouter)
  server = createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  User.findById = originals.userFindById
  Project.findById = originals.projectFindById
  Deliverable.find = originals.deliverableFind
  Deliverable.findOne = originals.deliverableFindOne
  WorkSample.countDocuments = originals.workSampleCount
  WorkSample.create = originals.workSampleCreate
  Video.find = originals.videoFind
  if (previousJwtSecret === undefined) delete process.env.JWT_SECRET
  else process.env.JWT_SECRET = previousJwtSecret
})

test('rejects file types that do not match the selected sample type and enforces size limits', () => {
  assert.throws(() => validateWorkSampleFile('image', {
    buffer: Buffer.from('%PDF-1.7'),
    mimetype: 'application/pdf',
    size: 8,
  }), /does not match image/)
  assert.throws(() => validateWorkSampleFile('document', {
    buffer: Buffer.from('%PDF-1.7'),
    mimetype: 'application/pdf',
    size: 10 * 1024 * 1024 + 1,
  }), /no larger than 10 MB/)
  assert.throws(() => validateWorkSampleFile('document', {
    buffer: Buffer.from('not a PDF'),
    mimetype: 'application/pdf',
    size: 9,
  }), /contents do not match/)
})

test('project non-members cannot list deliverables', async () => {
  const response = await fetch(`${baseUrl}/projects/${projectId}/deliverables`, {
    headers: { Authorization: `Bearer ${jwt.sign({ id: String(outsiderId) }, process.env.JWT_SECRET)}` },
  })
  assert.equal(response.status, 403)
})

test('project members cannot review deliverables', async () => {
  reviewSaved = false
  const response = await fetch(`${baseUrl}/projects/${projectId}/deliverables/${new mongoose.Types.ObjectId()}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'approved' }),
  })
  assert.equal(response.status, 403)
  assert.equal(reviewSaved, false)
})

test('enforces the 10-sample account limit on link submissions', async () => {
  const response = await fetch(`${baseUrl}/users/me/samples`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Portfolio link',
      taskType: 'Script Writing',
      sampleType: 'link',
      url: 'https://example.com/work',
    }),
  })
  assert.equal(response.status, 409)
})

test('legacy video records still appear as video deliverables with safe defaults', async () => {
  const response = await fetch(`${baseUrl}/projects/${projectId}/deliverables`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const { deliverables } = await response.json()
  const legacyVideo = deliverables[0]
  assert.equal(response.status, 200)
  assert.equal(legacyVideo.type, 'video')
  assert.equal(legacyVideo.workType, 'Video Editing')
  assert.equal(legacyVideo.title, 'Old video')
  assert.equal(legacyVideo.fileUrl, '/uploads/videos/old.mp4')
  assert.equal(legacyVideo.status, 'submitted')
  assert.equal(legacyVideo.legacyVideo, true)
})
