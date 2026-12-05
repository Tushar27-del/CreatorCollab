import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'node:http'

process.env.JWT_SECRET = 'my-tasks-tests-only'

const mongoose = await import('mongoose')
const express = (await import('express')).default
const jwt = (await import('jsonwebtoken')).default
const User = (await import('../src/models/User.js')).default
const { Task } = await import('../src/models/index.js')
const { taskRouter } = await import('../src/routes/tasks.js')

const userId = new mongoose.Types.ObjectId()
const assigneeId = new mongoose.Types.ObjectId()
const unrelatedUserId = new mongoose.Types.ObjectId()
const originalUserFindById = User.findById
const originalTaskFind = Task.find
const populatedPaths = []
const ids = {
  createdByMe: new mongoose.Types.ObjectId(),
  assignedAndCreatedByMe: new mongoose.Types.ObjectId(),
  assignedToMe: new mongoose.Types.ObjectId(),
  unrelated: new mongoose.Types.ObjectId(),
}
const taskRecords = [
  { _id: ids.createdByMe, assignee: assigneeId, createdBy: userId },
  { _id: ids.assignedAndCreatedByMe, assignee: userId, createdBy: userId },
  { _id: ids.assignedToMe, assignee: userId, createdBy: unrelatedUserId },
  { _id: ids.unrelated, assignee: unrelatedUserId, createdBy: unrelatedUserId },
]

let server
let baseUrl

before(async () => {
  User.findById = (id) => ({
    select: async () => String(id) === String(userId) ? { _id: userId } : null,
  })
  Task.find = (filter) => {
    const query = {
      populate(path) {
        populatedPaths.push(path)
        return this
      },
      sort: async () => taskRecords.filter((task) => filter.$or.some((condition) => (
        String(task[Object.keys(condition)[0]]) === String(Object.values(condition)[0])
      ))),
    }
    return query
  }

  const app = express()
  app.use('/tasks', taskRouter)
  server = createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  User.findById = originalUserFindById
  Task.find = originalTaskFind
})

test('GET /tasks/mine includes tasks created by or assigned to the current user once', async () => {
  const response = await fetch(`${baseUrl}/tasks/mine`, {
    headers: {
      Authorization: `Bearer ${jwt.sign({ id: String(userId) }, process.env.JWT_SECRET)}`,
    },
  })
  const { tasks } = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(tasks.map((task) => String(task._id)), [
    String(ids.createdByMe),
    String(ids.assignedAndCreatedByMe),
    String(ids.assignedToMe),
  ])
  assert.equal(new Set(tasks.map((task) => String(task._id))).size, 3)
  assert.deepEqual(populatedPaths, ['project', 'assignee', 'createdBy'])
})
