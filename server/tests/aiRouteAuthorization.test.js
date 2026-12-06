import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../src/models/User.js'
import { AiSuggestion, PortfolioItem } from '../src/models/index.js'
import aiRouter from '../src/routes/ai.js'
import usersRouter from '../src/routes/users.js'

const ownerId = new mongoose.Types.ObjectId()
const outsiderId = new mongoose.Types.ObjectId()
const suggestionId = new mongoose.Types.ObjectId()
const originalUserFindById = User.findById
const originalUserFindOne = User.findOne
const originalSuggestionFind = AiSuggestion.find
const originalPortfolioFind = PortfolioItem.find
const oldJwtSecret = process.env.JWT_SECRET
let server
let baseUrl
let publicProjection

before(async () => {
  process.env.JWT_SECRET = 'test-secret'
  User.findById = (id) => ({
    select: async () => ({ _id: id, aiEnhanceMode: 'suggest' }),
  })
  User.findOne = () => ({
    select: async (projection) => {
      publicProjection = projection
      const user = {
        _id: ownerId,
        username: 'public_creator',
        displayName: 'Public Creator',
        loginHistory: [{ ip: '192.0.2.1', userAgent: 'test browser' }],
      }
      if (projection.split(/\s+/).includes('-loginHistory')) delete user.loginHistory
      return user
    },
  })
  AiSuggestion.find = (query) => ({
    sort() { return this },
    limit() { return this },
    lean: async () => {
      if (String(query.user) !== String(ownerId) || query.status !== 'pending') return []
      return [{
        _id: suggestionId,
        user: ownerId,
        targetType: 'user',
        targetId: ownerId,
        field: 'bio',
        originalValue: '',
        suggestedValue: 'A safe suggestion',
        status: 'pending',
      }]
    },
  })
  PortfolioItem.find = () => ({
    select() { return this },
    lean: async () => [],
  })
  const app = express()
  app.use(express.json())
  app.use('/api/v1/ai', aiRouter)
  app.use('/api/v1/users', usersRouter)
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/ai`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  User.findById = originalUserFindById
  User.findOne = originalUserFindOne
  AiSuggestion.find = originalSuggestionFind
  PortfolioItem.find = originalPortfolioFind
  if (oldJwtSecret === undefined) delete process.env.JWT_SECRET
  else process.env.JWT_SECRET = oldJwtSecret
})

function tokenFor(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET)
}

test('AI suggestion routes require authentication', async () => {
  const response = await fetch(`${baseUrl}/suggestions`)
  assert.equal(response.status, 401)
})

test('an outsider cannot list another user’s suggestions', async () => {
  const response = await fetch(`${baseUrl}/suggestions`, {
    headers: { Authorization: `Bearer ${tokenFor(outsiderId)}` },
  })
  assert.equal(response.status, 200)
  assert.deepEqual((await response.json()).suggestions, [])
})

test('the owner can list only their own suggestions', async () => {
  const response = await fetch(`${baseUrl}/suggestions`, {
    headers: { Authorization: `Bearer ${tokenFor(ownerId)}` },
  })
  assert.equal(response.status, 200)
  const payload = await response.json()
  assert.equal(payload.suggestions.length, 1)
  assert.equal(payload.suggestions[0]._id, String(suggestionId))
})

test('public profile responses exclude login history', async () => {
  const response = await fetch(`${baseUrl.replace('/ai', '/users')}/public_creator`)
  assert.equal(response.status, 200)
  assert.ok(publicProjection.split(/\s+/).includes('-loginHistory'))
  assert.equal('loginHistory' in (await response.json()).user, false)
})
