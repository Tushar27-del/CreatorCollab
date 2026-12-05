import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateTemporaryPassword } from '../database-logs/accountManagement.js'
import { printTemporaryPassword } from '../database-logs/cliOutput.js'
import { createDatabaseLogLine, describeAccountEvent } from '../database-logs/logWriter.js'
import { maskIdentifier, truncateIp } from '../src/utils/accountActivity.js'

test('temporary passwords are strong and meet every required character class', () => {
  const password = generateTemporaryPassword()
  assert.ok(password.length >= 24)
  assert.match(password, /[A-Z]/)
  assert.match(password, /[a-z]/)
  assert.match(password, /\d/)
  assert.match(password, /[^A-Za-z0-9]/)
})

test('CLI output prints a temporary password only in the one-time message', () => {
  const originalLog = console.log
  const output = []
  console.log = (...values) => output.push(values.join(' '))
  try {
    printTemporaryPassword('creator_one', 'Temporary-A1!pass', 'User created')
  } finally {
    console.log = originalLog
  }
  assert.equal(output.length, 1)
  assert.equal(output[0].split('Temporary-A1!pass').length - 1, 1)
})

test('file log serialization never includes supplied credential fields', () => {
  const line = createDatabaseLogLine({
    at: new Date('2026-11-08T10:51:02.000Z'),
    type: 'login',
    username: 'creator_one',
    name: 'Creator One',
    ipTruncated: '203.0.113.0',
    userAgent: 'Chrome/120 on Windows',
    password: 'NeverWriteThisPassword1!',
    passwordHash: '$2b$12$NeverWriteThisHash',
    token: 'jwt-secret-token',
    reason: 'successful login',
  })
  assert.equal(line.trim().split('\n').length, 1)
  assert.doesNotMatch(line, /NeverWriteThisPassword1|NeverWriteThisHash|jwt-secret-token|passwordHash/)
  assert.match(line, /"ip":"203\.0\.113\.0"/)
  assert.match(line, /"device":"Chrome on Windows"/)
  assert.match(line, /"note":"Successful sign-in \(successful login\)"/)
})

test('activity notes identify login events without exposing passwords', () => {
  assert.equal(describeAccountEvent({ type: 'login' }), 'Successful sign-in')
  assert.equal(
    describeAccountEvent({ type: 'password_reset' }),
    'Password reset; temporary password not logged',
  )
})

test('identifier and IP helpers mask account and network details', () => {
  assert.equal(maskIdentifier('creator@gmail.com'), 'c***@gmail.com')
  assert.equal(maskIdentifier('creator_one'), 'c***')
  assert.equal(truncateIp('203.0.113.42'), '203.0.113.0')
  assert.equal(truncateIp('2001:db8:abcd:1234:5678::1'), '2001:db8:abcd:1234::/64')
})
