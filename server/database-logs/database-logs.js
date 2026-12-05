import 'dotenv/config'
import readline from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import mongoose from 'mongoose'
import { connectDB } from '../src/config/db.js'
import User from '../src/models/User.js'
import Project from '../src/models/Project.js'
import { LoginEvent, Session } from '../src/models/index.js'
import {
  activateUser,
  activeSessions,
  addUser,
  createAdmin,
  createAdminAuditLog,
  deleteReview,
  deleteUser,
  ensureLegacyAdminRoles,
  forceLogoutUser,
  hideReview,
  listReviews,
  listUsers,
  resetUserPassword,
  restoreReview,
  suspendUser,
  userHistory,
} from './accountManagement.js'
import { printTemporaryPassword } from './cliOutput.js'
import { describeAccountEvent } from './logWriter.js'

const colors = {
  reset: '\x1b[0m',
  gray: '\x1b[90m',
  cyan: '\x1b[36m',
}
const color = (value, tint) => stdout.isTTY ? `${tint}${value}${colors.reset}` : String(value)

function parseArgs(args) {
  const positionals = []
  const options = {}
  for (const arg of args) {
    if (arg.startsWith('--')) {
      const [key, ...rest] = arg.slice(2).split('=')
      options[key] = rest.length ? rest.join('=') : true
    } else positionals.push(arg)
  }
  return { positionals, options }
}

function table(rows, columns) {
  if (!rows.length) {
    console.log('No records found.')
    return
  }
  const widths = columns.map((column) => Math.max(column.label.length, ...rows.map((row) =>
    String(column.value(row) ?? '—').replace(/[\r\n]/g, ' ').length,
  )))
  console.log(columns.map((column, index) => column.label.padEnd(widths[index])).join('  '))
  console.log(widths.map((width) => '-'.repeat(width)).join('  '))
  for (const row of rows) {
    console.log(columns.map((column, index) =>
      String(column.value(row) ?? '—').replace(/[\r\n]/g, ' ').padEnd(widths[index]),
    ).join('  '))
  }
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

async function ask(question) {
  const prompt = readline.createInterface({ input: stdin, output: stdout })
  try { return (await prompt.question(question)).trim() } finally { prompt.close() }
}

async function askHidden(question) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('A terminal is required to enter the admin password securely.')
  }
  stdout.write(question)
  stdin.setRawMode(true)
  stdin.resume()
  return new Promise((resolve, reject) => {
    let value = ''
    const cleanup = () => {
      stdin.setRawMode(false)
      stdin.pause()
      stdin.removeListener('data', onData)
      stdout.write('\n')
    }
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          cleanup()
          reject(new Error('Cancelled.'))
          return
        }
        if (char === '\r' || char === '\n') {
          cleanup()
          resolve(value)
          return
        }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
        else if (char >= ' ') value += char
      }
    }
    stdin.on('data', onData)
  })
}

async function confirmAction(question, hardPhrase = '') {
  const answer = await ask(hardPhrase ? `${question}\nType "${hardPhrase}" to continue: ` : `${question} [y/N]: `)
  return hardPhrase ? answer === hardPhrase : answer.toLowerCase() === 'y'
}

function printEvent(event) {
  const user = event.user && typeof event.user === 'object'
    ? event.user.username || event.user.displayName || 'unknown account'
    : event.user || event.identifierMasked || 'unknown account'
  const type = String(event.type || '').toUpperCase()
  table([{
    at: formatDate(event.at),
    type,
    username: user,
    note: describeAccountEvent(event),
    ip: event.ipTruncated,
  }], [
    { label: 'time', value: (row) => row.at },
    { label: 'event', value: (row) => row.type },
    { label: 'username', value: (row) => row.username },
    { label: 'note', value: (row) => row.note },
    { label: 'IP (truncated)', value: (row) => row.ip },
  ])
}

async function getWatchStats() {
  const onlineSince = new Date(Date.now() - 2 * 60 * 1000)
  const [onlineUsers, users, todayEvents] = await Promise.all([
    Session.distinct('user', {
      revokedAt: null,
      expiresAt: { $gt: new Date() },
      lastSeenAt: { $gte: onlineSince },
    }),
    User.countDocuments({ status: { $ne: 'deleted' } }),
    LoginEvent.aggregate([
      { $match: { at: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]),
  ])
  const count = (type) => todayEvents.find((entry) => entry._id === type)?.count || 0
  return `ONLINE NOW ${onlineUsers.length}  USERS ${users}  LOGINS TODAY ${count('login')}  FAILED TODAY ${count('failed_login')}`
}

async function watchLogs() {
  console.log(color('Database logs — live account activity (Ctrl+C to stop)', colors.cyan))
  let stopping = false
  let changeStreams = []
  let pollingTimer
  let statsTimer
  let cursor = null
  const closeStreams = async () => {
    await Promise.all(changeStreams.map((stream) => stream.close().catch(() => {})))
    changeStreams = []
  }
  const shutdown = async () => {
    if (stopping) return
    stopping = true
    clearInterval(pollingTimer)
    clearInterval(statsTimer)
    await closeStreams()
    await mongoose.disconnect()
  }
  process.once('SIGINT', shutdown)
  const showStats = async () => {
    if (stopping) return
    try { console.log(`\n${await getWatchStats()}`) } catch { console.log('Activity counts temporarily unavailable.') }
  }
  const beginPolling = async (reason) => {
    await closeStreams()
    console.log(`Watching mode: polling every 2 seconds (${reason}).`)
    const latest = await LoginEvent.findOne().sort({ _id: -1 }).select('_id').lean()
    cursor = latest?._id || null
    pollingTimer = setInterval(async () => {
      if (stopping) return
      try {
        const query = cursor ? { _id: { $gt: cursor } } : {}
        const events = await LoginEvent.find(query).sort({ _id: 1 }).limit(200)
          .populate('user', 'username displayName').lean()
        for (const event of events) {
          printEvent(event)
          cursor = event._id
        }
        await showStats()
      } catch {
        console.error('Polling database logs failed; will retry.')
      }
    }, 2000)
    pollingTimer.unref?.()
  }

  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 })
    const supportsChangeStreams = Boolean(hello.setName || hello.msg === 'isdbgrid')
    if (!supportsChangeStreams) {
      await beginPolling('MongoDB server does not advertise replica-set or sharded mode')
    } else {
      const eventStream = LoginEvent.watch([], { fullDocument: 'updateLookup' })
      const sessionStream = Session.watch([], { fullDocument: 'updateLookup' })
      changeStreams = [eventStream, sessionStream]
      for (const stream of changeStreams) {
        stream.on('error', () => {
          if (!pollingTimer && !stopping) beginPolling('change stream unavailable on this MongoDB tier')
        })
      }
      eventStream.on('change', (change) => {
        if (change.operationType === 'insert' && change.fullDocument) printEvent(change.fullDocument)
        showStats()
      })
      sessionStream.on('change', showStats)
      console.log('Watching mode: MongoDB change streams.')
      await showStats()
    }
    statsTimer = setInterval(showStats, 10000)
    await new Promise((resolve) => {
      const onStop = () => {
        process.removeListener('SIGINT', onStop)
        resolve()
      }
      process.once('SIGINT', onStop)
    })
  } finally {
    await shutdown()
    process.removeListener('SIGINT', shutdown)
  }
}

async function commandUsers(options) {
  const users = await listUsers({
    status: options.status,
    online: Boolean(options.online),
    search: options.search || '',
  })
  table(users, [
    { label: 'username', value: (user) => user.username },
    { label: 'name', value: (user) => user.name },
    { label: 'email', value: (user) => user.email },
    { label: 'status', value: (user) => user.status },
    { label: 'online', value: (user) => user.online ? 'yes' : 'no' },
    { label: 'last login', value: (user) => formatDate(user.lastLoginAt) },
    { label: 'last logout', value: (user) => formatDate(user.lastLogoutAt) },
    { label: 'joined', value: (user) => formatDate(user.joined) },
    { label: 'passwordSet', value: (user) => user.passwordSet ? 'yes' : 'no' },
    { label: 'passwordChangedAt', value: (user) => formatDate(user.passwordChangedAt) },
    { label: 'mustChangePassword', value: (user) => user.mustChangePassword ? 'yes' : 'no' },
    { label: 'failedAttempts', value: (user) => user.failedAttempts },
  ])
}

async function commandHistory(options) {
  const events = await userHistory({
    username: options.user,
    limit: options.limit,
    from: options.from,
    to: options.to,
  })
  table(events, [
    { label: 'at', value: (event) => formatDate(event.at) },
    { label: 'type', value: (event) => event.type },
    { label: 'user', value: (event) => event.user?.username || event.identifierMasked || 'deleted/unknown' },
    { label: 'note', value: (event) => describeAccountEvent(event) },
    { label: 'IP (truncated)', value: (event) => event.ipTruncated },
  ])
}

async function commandSessions() {
  const sessions = await activeSessions()
  table(sessions, [
    { label: 'username', value: (session) => session.user?.username },
    { label: 'name', value: (session) => session.user?.displayName },
    { label: 'last seen', value: (session) => formatDate(session.lastSeenAt) },
    { label: 'expires', value: (session) => formatDate(session.expiresAt) },
    { label: 'IP (truncated)', value: (session) => session.ipTruncated },
    { label: 'device', value: (session) => session.userAgent },
  ])
}

async function promptNewUser() {
  return {
    displayName: await ask('Name: '),
    username: await ask('Username: '),
    email: await ask('Email: '),
  }
}

async function runCommand(command, args) {
  const { positionals, options } = parseArgs(args)
  switch (command) {
    case 'watch':
      return watchLogs()
    case 'users':
      return commandUsers(options)
    case 'history':
      return commandHistory(options)
    case 'sessions':
      return commandSessions()
    case 'add-user': {
      const details = await promptNewUser()
      if (!await confirmAction(`Create user ${details.username}?`)) return console.log('Cancelled.')
      const result = await addUser(details)
      printTemporaryPassword(result.user.username, result.temporaryPassword, 'User created')
      return
    }
    case 'create-admin': {
      const details = await promptNewUser()
      const password = await askHidden('Admin password (hidden): ')
      if (!await confirmAction(`Create admin account ${details.username}?`)) return console.log('Cancelled.')
      const user = await createAdmin({ ...details, password })
      console.log(`Admin ${user.username} created. The password was not displayed or logged.`)
      return
    }
    case 'reset-password': {
      const username = positionals[0]
      if (!username) throw new Error('Usage: reset-password <username>')
      if (!await confirmAction(`Reset password for ${username} and revoke their sessions?`)) return console.log('Cancelled.')
      const result = await resetUserPassword(username)
      printTemporaryPassword(result.user.username, result.temporaryPassword, 'Password reset')
      return
    }
    case 'suspend': {
      const username = positionals[0]
      if (!username) throw new Error('Usage: suspend <username>')
      if (!await confirmAction(`Suspend ${username} and revoke their sessions?`)) return console.log('Cancelled.')
      const result = await suspendUser(username)
      console.log(`${username} suspended; ${result.sessionsRevoked} session(s) revoked.`)
      return
    }
    case 'activate': {
      const username = positionals[0]
      if (!username) throw new Error('Usage: activate <username>')
      if (!await confirmAction(`Activate ${username}?`)) return console.log('Cancelled.')
      await activateUser(username)
      console.log(`${username} activated.`)
      return
    }
    case 'force-logout': {
      const username = positionals[0]
      if (!username) throw new Error('Usage: force-logout <username>')
      if (!await confirmAction(`Revoke all sessions for ${username}?`)) return console.log('Cancelled.')
      const result = await forceLogoutUser(username)
      console.log(`${username}: revoked ${result.sessionsRevoked} session(s).`)
      return
    }
    case 'delete-user': {
      const username = positionals[0]
      if (!username) throw new Error('Usage: delete-user <username> [--hard]')
      const hard = Boolean(options.hard)
      const confirmed = await confirmAction(
        `${hard ? 'HARD DELETE' : 'Soft delete'} ${username}?`,
        hard ? `DELETE ${username}` : '',
      )
      if (!confirmed) return console.log('Cancelled.')
      const result = await deleteUser(username, { hard })
      console.log(`${username} ${result.hard ? 'hard deleted' : 'soft deleted'}.`)
      return
    }
    case 'reviews': {
      const reviews = await listReviews({ hidden: Boolean(options.hidden) })
      table(reviews, [
        { label: 'id', value: (review) => review._id },
        { label: 'rating', value: (review) => review.rating },
        { label: 'author', value: (review) => review.author?.username || 'anonymous' },
        { label: 'recipient', value: (review) => review.recipient?.username || 'anonymous' },
        { label: 'hidden', value: (review) => review.isHidden ? 'yes' : 'no' },
        { label: 'comment', value: (review) => review.comment },
      ])
      return
    }
    case 'hide-review': {
      const id = positionals[0]
      const reason = options.reason
      if (!id || typeof reason !== 'string') throw new Error('Usage: hide-review <id> --reason="..."')
      if (!await confirmAction(`Hide review ${id}?`)) return console.log('Cancelled.')
      await hideReview(id, reason)
      console.log(`Review ${id} hidden.`)
      return
    }
    case 'restore-review': {
      const id = positionals[0]
      if (!id) throw new Error('Usage: restore-review <id>')
      if (!await confirmAction(`Restore review ${id}?`)) return console.log('Cancelled.')
      await restoreReview(id)
      console.log(`Review ${id} restored.`)
      return
    }
    case 'delete-review': {
      const id = positionals[0]
      if (!id) throw new Error('Usage: delete-review <id>')
      if (!await confirmAction(`Permanently delete review ${id}?`)) return console.log('Cancelled.')
      await deleteReview(id)
      console.log(`Review ${id} deleted.`)
      return
    }
    case 'audit':
      return table(await createAdminAuditLog(options.action), [
        { label: 'at', value: (entry) => formatDate(entry.at) },
        { label: 'admin', value: (entry) => entry.admin },
        { label: 'action', value: (entry) => entry.action },
        { label: 'target', value: (entry) => entry.targetUser?.username || entry.details?.username },
        { label: 'details', value: (entry) => JSON.stringify(entry.details || {}) },
      ])
    default:
      throw new Error('Commands: watch, users, history, sessions, add-user, reset-password, suspend, activate, force-logout, delete-user, reviews, hide-review, restore-review, delete-review, create-admin, audit')
  }
}

async function main() {
  const [command, ...args] = process.argv.slice(2)
  if (!command || command === '--help' || command === 'help') {
    console.log('Run from server/: npm run database-logs -- <command>')
    console.log('Commands: watch, users, history, sessions, add-user, reset-password, suspend, activate, force-logout, delete-user, reviews, hide-review, restore-review, delete-review, create-admin, audit')
    return
  }
  await connectDB()
  await ensureLegacyAdminRoles()
  try {
    await runCommand(command, args)
  } finally {
    if (command !== 'watch') await mongoose.disconnect()
  }
}

main().catch(async (error) => {
  console.error(error.message || 'Database logs command failed.')
  await mongoose.disconnect().catch(() => {})
  process.exitCode = 1
})
