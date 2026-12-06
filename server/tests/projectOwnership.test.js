import assert from 'node:assert/strict'
import { test } from 'node:test'
import mongoose from 'mongoose'
import { isProjectOwner } from '../src/utils/projectOwnership.js'

test('recognizes the owner from the owner reference or owner membership role', () => {
  const ownerId = new mongoose.Types.ObjectId()
  const project = {
    owner: new mongoose.Types.ObjectId(),
    members: [{ user: ownerId, role: 'owner' }],
  }

  assert.equal(isProjectOwner(project, String(ownerId)), true)
  assert.equal(isProjectOwner({ ...project, owner: ownerId }, String(ownerId)), true)
})

test('does not recognize regular members as project owners', () => {
  const memberId = new mongoose.Types.ObjectId()

  assert.equal(isProjectOwner({
    owner: new mongoose.Types.ObjectId(),
    members: [{ user: memberId, role: 'member' }],
  }, memberId), false)
})
