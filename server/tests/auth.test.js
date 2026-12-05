/**
 * Auth tests — run with: node --test tests/auth.test.js
 * Requires Node 18+ (built-in test runner) and a running MongoDB.
 */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import 'dotenv/config'

// Minimal fetch polyfill check
const BASE = `http://localhost:${process.env.PORT || 5000}/api/v1`

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}

async function get(path, token) {
  const res = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  return { status: res.status, body: await res.json() }
}

const testUser = {
  displayName: 'Test User',
  username: `testuser_${Date.now()}`,
  email: `test_${Date.now()}@example.com`,
  password: 'password123',
}

let token = ''

describe('Auth', () => {
  it('registers a new user', async () => {
    const { status, body } = await post('/auth/register', testUser)
    assert.equal(status, 201)
    assert.ok(body.token)
    assert.equal(body.user.email, testUser.email)
    assert.ok(!body.user.passwordHash, 'passwordHash must not be returned')
    token = body.token
  })

  it('rejects duplicate registration', async () => {
    const { status } = await post('/auth/register', testUser)
    assert.equal(status, 409)
  })

  it('logs in with correct credentials', async () => {
    const { status, body } = await post('/auth/login', { email: testUser.email, password: testUser.password })
    assert.equal(status, 200)
    assert.ok(body.token)
  })

  it('logs in with a case-insensitive email or username', async () => {
    const emailLogin = await post('/auth/login', {
      identifier: `  ${testUser.email.toUpperCase()}  `,
      password: testUser.password,
    })
    assert.equal(emailLogin.status, 200)
    assert.ok(emailLogin.body.token)

    const usernameLogin = await post('/auth/login', {
      identifier: testUser.username.toUpperCase(),
      password: testUser.password,
    })
    assert.equal(usernameLogin.status, 200)
    assert.ok(usernameLogin.body.token)
  })

  it('rejects wrong password', async () => {
    const { status } = await post('/auth/login', { email: testUser.email, password: 'wrongpassword' })
    assert.equal(status, 401)
  })

  it('returns current user on GET /auth/me', async () => {
    const { status, body } = await get('/auth/me', token)
    assert.equal(status, 200)
    assert.equal(body.user.email, testUser.email)
  })

  it('rejects unauthenticated GET /auth/me', async () => {
    const { status } = await get('/auth/me', null)
    assert.equal(status, 401)
  })
})
