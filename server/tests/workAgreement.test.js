import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createServer } from 'node:http'

process.env.JWT_SECRET = 'work-agreement-tests-only'

const mongoose = await import('mongoose')
const express = (await import('express')).default
const jwt = (await import('jsonwebtoken')).default
const User = (await import('../src/models/User.js')).default
const Project = (await import('../src/models/Project.js')).default
const WorkAgreement = (await import('../src/models/WorkAgreement.js')).default
const { CollaborationRequest, Notification } = await import('../src/models/index.js')
const router = (await import('../src/routes/projects.js')).default
const { requestRouter } = await import('../src/routes/tasks.js')
const { getWorkAgreementTotals, parseWorkPrice } = await import('../src/utils/workAgreement.js')

const ids = {
  owner: new mongoose.Types.ObjectId().toString(),
  memberA: new mongoose.Types.ObjectId().toString(),
  memberB: new mongoose.Types.ObjectId().toString(),
  outsider: new mongoose.Types.ObjectId().toString(),
  project: new mongoose.Types.ObjectId().toString(),
}
const users = Object.fromEntries(Object.entries(ids).map(([name, id]) => [id, {
  _id: new mongoose.Types.ObjectId(id),
  displayName: name === 'memberA' ? 'Member A' : name,
  status: 'active',
}]))
const originalMethods = {
  userFindById: User.findById,
  projectFindById: Project.findById,
  projectFindByIdAndUpdate: Project.findByIdAndUpdate,
  projectDeleteOne: Project.deleteOne,
  agreementFind: WorkAgreement.find,
  agreementFindOne: WorkAgreement.findOne,
  agreementSave: WorkAgreement.prototype.save,
  agreementPopulate: WorkAgreement.prototype.populate,
  requestFindOne: CollaborationRequest.findOne,
  requestFindById: CollaborationRequest.findById,
  requestCreate: CollaborationRequest.create,
  notificationCreate: Notification.create,
  notificationFindOneAndUpdate: Notification.findOneAndUpdate,
}

let server
let baseUrl
let project
let agreements
let notifications
let requests
let socketEvents
let collaborationRequest
let membershipUpdates
let notificationUpdates

function idRef(id) {
  return {
    equals: (other) => String(id) === String(other),
    toString: () => String(id),
  }
}

function makeProject(status = 'open') {
  return {
    _id: new mongoose.Types.ObjectId(ids.project),
    title: 'Test project',
    status,
    owner: idRef(ids.owner),
    members: [{ user: idRef(ids.memberA) }, { user: idRef(ids.memberB) }],
    async save() { return this },
  }
}

function makeAgreement(memberId, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    project: new mongoose.Types.ObjectId(ids.project),
    member: new mongoose.Types.ObjectId(memberId),
    role: 'Editor',
    minPrice: 1000,
    maxPrice: 2000,
    offerPrice: null,
    agreedPrice: null,
    status: 'open',
    history: [],
    async save() { return this },
    async populate() {
      const memberId = String(this.member?._id || this.member)
      this.member = { _id: new mongoose.Types.ObjectId(memberId), displayName: users[memberId]?.displayName }
      return this
    },
    ...overrides,
  }
}

function freshAgreement(source) {
  const agreement = {
    ...source,
    member: new mongoose.Types.ObjectId(String(source.member?._id || source.member)),
    history: [...source.history],
  }
  agreement.save = async () => {
    Object.assign(source, agreement)
    return agreement
  }
  agreement.populate = async () => {
    agreement.member = {
      _id: new mongoose.Types.ObjectId(String(agreement.member)),
      displayName: users[String(agreement.member)]?.displayName,
    }
    return agreement
  }
  return agreement
}

function token(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET)
}

async function request(path, userId, { method = 'GET', body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token(userId)}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { response, data: await response.json() }
}

before(async () => {
  User.findById = (id) => ({ select: async () => users[String(id)] || null })
  Project.findById = async (id) => String(id) === ids.project ? project : null
  Project.findByIdAndUpdate = async (_id, update) => { membershipUpdates.push(update) }
  Project.deleteOne = async () => ({ deletedCount: 1 })
  CollaborationRequest.findOne = async () => null
  CollaborationRequest.findById = async (id) => String(id) === String(collaborationRequest?._id) ? collaborationRequest : null
  CollaborationRequest.create = async (request) => {
    requests.push(request)
    return { _id: new mongoose.Types.ObjectId(), ...request }
  }
  WorkAgreement.find = () => ({
    populate() {
      agreements.forEach((agreement) => {
        const memberId = String(agreement.member?._id || agreement.member)
        agreement.member = { _id: new mongoose.Types.ObjectId(memberId), displayName: users[memberId]?.displayName }
      })
      return this
    },
    sort: async () => agreements,
  })
  WorkAgreement.findOne = async ({ member }) => {
    const agreement = agreements.find(
    (agreement) => String(agreement.member?._id || agreement.member) === String(member),
    )
    return agreement ? freshAgreement(agreement) : null
  }
  WorkAgreement.prototype.save = async function saveAgreement() {
    const index = agreements.findIndex((agreement) => (
      String(agreement.member?._id || agreement.member) === String(this.member)
    ))
    if (index < 0) agreements.push(this)
    else agreements[index] = this
    return this
  }
  WorkAgreement.prototype.populate = async function populateAgreement() { return this }
  Notification.create = async (notification) => {
    notifications.push(notification)
    return notification
  }
  Notification.findOneAndUpdate = async (filter, update) => {
    notificationUpdates.push({ filter, update })
    return null
  }

  const app = express()
  app.use(express.json())
  app.set('io', {
    to(room) {
      return {
        emit(event, payload) { socketEvents.push({ room, event, payload }) },
      }
    },
  })
  app.use('/projects', router)
  app.use('/requests', requestRouter)
  server = createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

beforeEach(() => {
  project = makeProject()
  agreements = []
  notifications = []
  requests = []
  socketEvents = []
  collaborationRequest = null
  membershipUpdates = []
  notificationUpdates = []
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  User.findById = originalMethods.userFindById
  Project.findById = originalMethods.projectFindById
  Project.findByIdAndUpdate = originalMethods.projectFindByIdAndUpdate
  Project.deleteOne = originalMethods.projectDeleteOne
  WorkAgreement.find = originalMethods.agreementFind
  WorkAgreement.findOne = originalMethods.agreementFindOne
  WorkAgreement.prototype.save = originalMethods.agreementSave
  WorkAgreement.prototype.populate = originalMethods.agreementPopulate
  CollaborationRequest.findOne = originalMethods.requestFindOne
  CollaborationRequest.findById = originalMethods.requestFindById
  CollaborationRequest.create = originalMethods.requestCreate
  Notification.create = originalMethods.notificationCreate
  Notification.findOneAndUpdate = originalMethods.notificationFindOneAndUpdate
})

test('owner can view all agreements and derived budget totals', async () => {
  agreements.push(
    makeAgreement(ids.memberA, { agreedPrice: 1500, status: 'agreed' }),
    makeAgreement(ids.memberB, { status: 'outside_range', offerPrice: 2500 }),
  )

  const { response, data } = await request(`/projects/${ids.project}/budget`, ids.owner)
  assert.equal(response.status, 200)
  assert.equal(data.agreements.length, 2)
  assert.deepEqual(data.totals, {
    agreedTotal: 1500,
    plannedMin: 2000,
    plannedMax: 4000,
    offersToReview: 1,
  })
})

test('owner membership can authorize budget access when the owner reference is stale', async () => {
  project.owner = idRef(ids.outsider)
  project.members.push({ user: idRef(ids.owner), role: 'owner' })

  const budget = await request(`/projects/${ids.project}/budget`, ids.owner)
  assert.equal(budget.response.status, 200)

  const range = await request(`/projects/${ids.project}/budget/${ids.memberA}/range`, ids.owner, {
    method: 'PUT',
    body: { role: 'Editor', minPrice: 100, maxPrice: 200 },
  })
  assert.equal(range.response.status, 200)

  const decision = await request(`/projects/${ids.project}/budget/${ids.memberA}/decision`, ids.owner, {
    method: 'PATCH',
    body: { decision: 'agree' },
  })
  assert.equal(decision.response.status, 409)
  assert.equal(decision.data.message, 'There is no offer to review')
})

test('member sees only their own agreement and project agreed total', async () => {
  agreements.push(
    makeAgreement(ids.memberA, { agreedPrice: 1500, status: 'agreed' }),
    makeAgreement(ids.memberB, { minPrice: 9000, maxPrice: 12000 }),
  )

  const { response, data } = await request(`/projects/${ids.project}/budget`, ids.memberA)
  assert.equal(response.status, 200)
  assert.equal(data.agreements.length, 1)
  assert.equal(String(data.agreements[0].member._id), ids.memberA)
  assert.equal(data.totals.agreedTotal, 1500)
  assert.equal('plannedMin' in data.totals, false)
})

test('outsider cannot view project budget', async () => {
  const { response } = await request(`/projects/${ids.project}/budget`, ids.outsider)
  assert.equal(response.status, 403)
})

test('only the project owner can delete a project', async () => {
  const outsiderResult = await request(`/projects/${ids.project}`, ids.outsider, { method: 'DELETE' })
  assert.equal(outsiderResult.response.status, 403)

  const ownerResult = await request(`/projects/${ids.project}`, ids.owner, { method: 'DELETE' })
  assert.equal(ownerResult.response.status, 200)
  assert.equal(ownerResult.data.message, 'Project deleted')
})

test('project owners can update the custom platform name', async () => {
  const { response, data } = await request(`/projects/${ids.project}`, ids.owner, {
    method: 'PATCH',
    body: { customPlatform: 'Twitch' },
  })

  assert.equal(response.status, 200)
  assert.equal(data.project.customPlatform, 'Twitch')
})

test('new collaboration requests are sent to the project owner in real time', async () => {
  const { response } = await request(`/projects/${ids.project}/requests`, ids.outsider, {
    method: 'POST',
    body: {},
  })

  assert.equal(response.status, 201)
  assert.equal(socketEvents[0].room, `user:${ids.owner}`)
  assert.equal(socketEvents[0].event, 'project:request:new')
  assert.equal(socketEvents[0].payload.projectId, ids.project)
  assert.equal(socketEvents[1].event, 'notification:new')
  assert.equal(notifications[0].type, 'join_request')
})

test('project owners send recipient-specific invitations with a notification', async () => {
  const { response } = await request(`/projects/${ids.project}/requests`, ids.owner, {
    method: 'POST',
    body: { recipientId: ids.outsider },
  })

  assert.equal(response.status, 201)
  assert.equal(String(requests[0].recipient), ids.outsider)
  assert.equal(requests[0].type, 'invitation')
  assert.equal(socketEvents[0].room, `user:${ids.outsider}`)
  assert.equal(socketEvents[1].event, 'notification:new')
  assert.equal(notifications[0].type, 'project_invite')
})

test('only the project owner can send invitations', async () => {
  const { response } = await request(`/projects/${ids.project}/requests`, ids.outsider, {
    method: 'POST',
    body: { recipientId: ids.memberA },
  })

  assert.equal(response.status, 403)
  assert.equal(requests.length, 0)
})

test('invitees can accept an invitation and the project owner receives an update', async () => {
  const requestId = new mongoose.Types.ObjectId()
  collaborationRequest = {
    _id: requestId,
    project: new mongoose.Types.ObjectId(ids.project),
    sender: idRef(ids.owner),
    recipient: idRef(ids.outsider),
    type: 'invitation',
    status: 'pending',
    async save() { return this },
  }

  const { response } = await request(`/requests/${requestId}`, ids.outsider, {
    method: 'PATCH',
    body: { status: 'accepted' },
  })

  assert.equal(response.status, 200)
  assert.equal(collaborationRequest.status, 'accepted')
  assert.equal(String(membershipUpdates[0].$addToSet.members.user), ids.outsider)
  assert.equal(notificationUpdates[0].update.type, 'project_invite_resolved')
  assert.equal(socketEvents[0].room, `user:${ids.owner}`)
  assert.equal(socketEvents[0].event, 'notification:new')
})

test('only owners can set ranges or decide, and members can offer only for themselves', async () => {
  agreements.push(makeAgreement(ids.memberA), makeAgreement(ids.memberB))
  const memberRangeResult = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/range`,
    ids.memberA,
    { method: 'PUT', body: { role: 'Editor', minPrice: 1000, maxPrice: 2000 } },
  )
  assert.equal(memberRangeResult.response.status, 403)

  let result = await request(
    `/projects/${ids.project}/budget/${ids.memberB}/offer`,
    ids.memberA,
    { method: 'POST', body: { offerPrice: 1500 } },
  )
  assert.equal(result.response.status, 403)

  result = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/decision`,
    ids.memberA,
    { method: 'PATCH', body: { decision: 'agree' } },
  )
  assert.equal(result.response.status, 403)

  result = await request(
    `/projects/${ids.project}/budget/${ids.owner}/range`,
    ids.owner,
    { method: 'PUT', body: { role: 'Owner', minPrice: 1, maxPrice: 2 } },
  )
  assert.equal(result.response.status, 400)
})

test('outsiders cannot change ranges, submit offers, or decide offers', async () => {
  agreements.push(makeAgreement(ids.memberA, { offerPrice: 1500, status: 'proposed' }))

  const range = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/range`,
    ids.outsider,
    { method: 'PUT', body: { role: 'Editor', minPrice: 1000, maxPrice: 2000 } },
  )
  const offer = await request(
    `/projects/${ids.project}/budget/${ids.outsider}/offer`,
    ids.outsider,
    { method: 'POST', body: { offerPrice: 1000 } },
  )
  const decision = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/decision`,
    ids.outsider,
    { method: 'PATCH', body: { decision: 'agree' } },
  )

  assert.equal(range.response.status, 403)
  assert.equal(offer.response.status, 403)
  assert.equal(decision.response.status, 403)
})

test('owner creates a validated range and ignores client-supplied status or agreed price', async () => {
  const { response, data } = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/range`,
    ids.owner,
    { method: 'PUT', body: { role: 'Video editor', minPrice: '4000', maxPrice: '6000', status: 'agreed', agreedPrice: 9999 } },
  )
  assert.equal(response.status, 200)
  assert.equal(data.agreement.status, 'open')
  assert.equal(data.agreement.agreedPrice, null)
  assert.equal(data.agreement.role, 'Video editor')
  assert.equal(notifications.length, 1)
  assert.equal(notifications[0].type, 'work_range_set')
})

test('member offers are classified on the server and pending offers cannot be replaced', async () => {
  agreements.push(makeAgreement(ids.memberA))

  let result = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/offer`,
    ids.memberA,
    { method: 'POST', body: { offerPrice: 2500, status: 'proposed' } },
  )
  assert.equal(result.response.status, 200)
  assert.equal(result.data.agreement.status, 'outside_range')
  assert.equal(result.data.agreement.offerPrice, 2500)
  assert.equal(notifications[0].type, 'work_offer_sent')

  result = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/offer`,
    ids.memberA,
    { method: 'POST', body: { offerPrice: 1500 } },
  )
  assert.equal(result.response.status, 409)
})

test('owner can agree or decline; agreement locks price and decline permits a new offer', async () => {
  agreements.push(makeAgreement(ids.memberA, { offerPrice: 2500, status: 'outside_range' }))

  let result = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/decision`,
    ids.owner,
    { method: 'PATCH', body: { decision: 'agree', agreedPrice: 1 } },
  )
  assert.equal(result.response.status, 200)
  assert.equal(result.data.agreement.agreedPrice, 2500)
  assert.equal(result.data.agreement.status, 'agreed')
  assert.equal(notifications[0].type, 'work_offer_decision')

  result = await request(
    `/projects/${ids.project}/budget/${ids.memberA}/offer`,
    ids.memberA,
    { method: 'POST', body: { offerPrice: 1600 } },
  )
  assert.equal(result.response.status, 409)

  agreements[0] = makeAgreement(ids.memberB, { offerPrice: 2500, status: 'outside_range' })
  result = await request(
    `/projects/${ids.project}/budget/${ids.memberB}/decision`,
    ids.owner,
    { method: 'PATCH', body: { decision: 'decline' } },
  )
  assert.equal(result.response.status, 200)
  assert.equal(result.data.agreement.offerPrice, null)
  assert.equal(result.data.agreement.status, 'declined')
  assert.equal(notifications.at(-1).type, 'work_offer_decision')

  result = await request(
    `/projects/${ids.project}/budget/${ids.memberB}/offer`,
    ids.memberB,
    { method: 'POST', body: { offerPrice: 1900 } },
  )
  assert.equal(result.response.status, 200)
  assert.equal(result.data.agreement.status, 'proposed')
})

test('invalid prices, non-members, and completed-project changes are rejected', async () => {
  const path = `/projects/${ids.project}/budget/${ids.memberA}/range`
  for (const range of [
    { minPrice: 0, maxPrice: 100 },
    { minPrice: 200, maxPrice: 100 },
    { minPrice: 1, maxPrice: 100000001 },
    { minPrice: 100000001, maxPrice: 100000001 },
  ]) {
    const invalidRange = await request(path, ids.owner, {
      method: 'PUT',
      body: { role: 'Editor', ...range },
    })
    assert.equal(invalidRange.response.status, 400)
  }

  let result = await request(`/projects/${ids.project}/budget/${ids.owner}/range`, ids.owner, {
    method: 'PUT',
    body: { role: 'Owner', minPrice: 1, maxPrice: 2 },
  })
  assert.equal(result.response.status, 400)

  project = makeProject('completed')
  result = await request(path, ids.owner, {
    method: 'PUT',
    body: { role: 'Editor', minPrice: 100, maxPrice: 200 },
  })
  assert.equal(result.response.status, 400)

  project = makeProject('archived')
  result = await request(path, ids.owner, {
    method: 'PUT',
    body: { role: 'Editor', minPrice: 100, maxPrice: 200 },
  })
  assert.equal(result.response.status, 400)

  assert.equal(parseWorkPrice(-1), null)
  assert.equal(parseWorkPrice(100000001), null)
  assert.equal(parseWorkPrice(0.1), null)
  assert.equal(parseWorkPrice(4000.4), 4000)
})

test('planned and agreed totals are computed from agreement records', () => {
  assert.deepEqual(getWorkAgreementTotals([
    { minPrice: 100, maxPrice: 200, agreedPrice: 150, status: 'agreed' },
    { minPrice: 300, maxPrice: 500, agreedPrice: null, status: 'proposed' },
  ]), {
    agreedTotal: 150,
    plannedMin: 400,
    plannedMax: 700,
    offersToReview: 1,
  })
})

test('model rejects reversed and excessive ranges', async () => {
  const reversed = new WorkAgreement({
    project: ids.project,
    member: ids.memberA,
    role: 'Editor',
    minPrice: 2000,
    maxPrice: 1000,
  })
  await assert.rejects(reversed.validate(), { name: 'ValidationError' })

  const excessive = new WorkAgreement({
    project: ids.project,
    member: ids.memberA,
    role: 'Editor',
    minPrice: 1,
    maxPrice: 100000001,
  })
  await assert.rejects(excessive.validate(), { name: 'ValidationError' })
})
