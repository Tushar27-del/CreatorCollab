import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import User from '../src/models/User.js'
import Project from '../src/models/Project.js'
import {
  AdminAuditLog,
  AiEnhancementRun,
  AiSuggestion,
  Feedback,
  LoginEvent,
  Notification,
  PortfolioItem,
  Session,
} from '../src/models/index.js'
import { recordAccountEvent } from '../src/utils/accountActivity.js'

const PASSWORD_ALPHABETS = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%_-']

export function generateTemporaryPassword() {
  const chars = PASSWORD_ALPHABETS.map((alphabet) => alphabet[randomInt(alphabet.length)])
  const alphabet = PASSWORD_ALPHABETS.join('')
  while (chars.length < 24) chars.push(alphabet[randomInt(alphabet.length)])
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1)
    ;[chars[index], chars[swap]] = [chars[swap], chars[index]]
  }
  return chars.join('')
}

function safeAuditDetails(details = {}) {
  const clean = {}
  for (const [key, value] of Object.entries(details)) {
    if (/password|hash|token|secret|credential/i.test(key)) continue
    if (typeof value === 'string') {
      clean[key] = value.replace(/[\r\n]/g, ' ').slice(0, 200)
    } else if (typeof value === 'number' || typeof value === 'boolean' || value == null) {
      clean[key] = value
    } else if (Array.isArray(value)) {
      clean[key] = value.slice(0, 20).map((entry) => String(entry).slice(0, 100))
    }
  }
  return clean
}

export async function auditAdminAction(action, targetUser = null, details = {}) {
  return AdminAuditLog.create({
    admin: 'cli',
    action,
    targetUser,
    details: safeAuditDetails(details),
  })
}

export async function ensureLegacyAdminRoles() {
  const { migrateLegacyAccountData } = await import('../src/services/accountMigrations.js')
  await migrateLegacyAccountData()
}

function baseUserFields(user) {
  return {
    user: user?._id || null,
    username: user?.username || '',
    name: user?.displayName || '',
    identifier: user?.email || '',
  }
}

async function revokeUserSessions(user, reason) {
  const sessions = await Session.find({ user: user._id, revokedAt: null }).select('_id')
  if (!sessions.length) return 0
  await Session.updateMany(
    { user: user._id, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  )
  await User.updateOne({ _id: user._id }, { $set: { lastLogoutAt: new Date() } })
  return sessions.length
}

async function ensureAdminCanBeSuspended(user) {
  if (user.accessRole !== 'admin') return
  const count = await User.countDocuments({ accessRole: 'admin', status: 'active' })
  if (count <= 1) throw new Error('The last active admin cannot be suspended or deleted.')
}

async function ensureAdminCanBeDeleted(user) {
  if (user.accessRole !== 'admin') return
  const count = await User.countDocuments({ accessRole: 'admin', status: { $ne: 'deleted' } })
  if (count <= 1) throw new Error('The last remaining admin cannot be deleted.')
}

function preventCliSelfAction(user) {
  const operator = String(process.env.DATABASE_LOGS_ADMIN_USERNAME || '').trim().toLowerCase()
  if (operator && operator === user.username.toLowerCase()) {
    throw new Error('The active CLI administrator cannot suspend or delete their own account.')
  }
  if (user.accessRole === 'admin' && !operator) {
    throw new Error('Set DATABASE_LOGS_ADMIN_USERNAME to protect the active CLI administrator account.')
  }
}

export async function addUser({ displayName, username, email }) {
  const clean = {
    displayName: String(displayName || '').trim(),
    username: String(username || '').trim().toLowerCase(),
    email: String(email || '').trim().toLowerCase(),
  }
  if (!clean.displayName || !/^[a-z0-9_]{3,30}$/.test(clean.username) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) {
    throw new Error('Enter a name, username (3-30 letters/numbers/underscores), and valid email.')
  }
  if (await User.exists({ $or: [{ email: clean.email }, { username: clean.username }] })) {
    throw new Error('That email or username is already in use.')
  }
  const temporaryPassword = generateTemporaryPassword()
  const user = await User.create({
    ...clean,
    passwordHash: await bcrypt.hash(temporaryPassword, 12),
    accessRole: 'user',
    status: 'active',
    mustChangePassword: true,
    passwordChangedAt: new Date(),
  })
  await recordAccountEvent({ ...baseUserFields(user), type: 'user_created', reason: 'cli' })
  await auditAdminAction('user_created', user._id, { username: user.username })
  return { user, temporaryPassword }
}

export async function createAdmin({ displayName, username, email, password }) {
  const clean = {
    displayName: String(displayName || '').trim(),
    username: String(username || '').trim().toLowerCase(),
    email: String(email || '').trim().toLowerCase(),
  }
  if (!clean.displayName || !/^[a-z0-9_]{3,30}$/.test(clean.username) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) ||
    typeof password !== 'string' || password.length < 14 ||
    !/[a-z]/.test(password) || !/[A-Z]/.test(password) ||
    !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new Error('Enter valid account details and a 14+ character password with upper/lowercase, number, and symbol.')
  }
  if (await User.exists({ $or: [{ email: clean.email }, { username: clean.username }] })) {
    throw new Error('That email or username is already in use.')
  }
  const user = await User.create({
    ...clean,
    passwordHash: await bcrypt.hash(password, 12),
    accessRole: 'admin',
    isAdmin: true,
    status: 'active',
    passwordChangedAt: new Date(),
  })
  await recordAccountEvent({ ...baseUserFields(user), type: 'user_created', reason: 'cli_admin_created' })
  await auditAdminAction('admin_created', user._id, { username: user.username })
  return user
}

export async function resetUserPassword(username) {
  const user = await User.findOne({ username: String(username).toLowerCase(), status: { $ne: 'deleted' } })
  if (!user) throw new Error('Active or suspended user not found.')
  const temporaryPassword = generateTemporaryPassword()
  user.passwordHash = await bcrypt.hash(temporaryPassword, 12)
  user.passwordChangedAt = new Date()
  user.mustChangePassword = true
  user.failedAttempts = 0
  await user.save()
  await revokeUserSessions(user, 'password_reset')
  await recordAccountEvent({ ...baseUserFields(user), type: 'password_reset', reason: 'cli' })
  await auditAdminAction('password_reset', user._id, { username: user.username })
  return { user, temporaryPassword }
}

export async function suspendUser(username) {
  const user = await User.findOne({ username: String(username).toLowerCase(), status: { $ne: 'deleted' } })
  if (!user) throw new Error('User not found.')
  preventCliSelfAction(user)
  await ensureAdminCanBeSuspended(user)
  user.status = 'suspended'
  await user.save()
  const revoked = await revokeUserSessions(user, 'account_suspended')
  const fields = baseUserFields(user)
  await recordAccountEvent({ ...fields, type: 'user_suspended' })
  if (revoked) await recordAccountEvent({ ...fields, type: 'forced_logout', reason: 'account_suspended' })
  await auditAdminAction('user_suspended', user._id, { username: user.username, sessionsRevoked: revoked })
  return { user, sessionsRevoked: revoked }
}

export async function activateUser(username) {
  const user = await User.findOne({ username: String(username).toLowerCase(), status: { $ne: 'deleted' } })
  if (!user) throw new Error('User not found.')
  user.status = 'active'
  await user.save()
  await recordAccountEvent({ ...baseUserFields(user), type: 'user_activated' })
  await auditAdminAction('user_activated', user._id, { username: user.username })
  return user
}

export async function forceLogoutUser(username) {
  const user = await User.findOne({ username: String(username).toLowerCase(), status: { $ne: 'deleted' } })
  if (!user) throw new Error('User not found.')
  const revoked = await revokeUserSessions(user, 'forced_logout')
  const fields = baseUserFields(user)
  await recordAccountEvent({ ...fields, type: 'forced_logout', reason: 'cli' })
  await auditAdminAction('forced_logout', user._id, { username: user.username, sessionsRevoked: revoked })
  return { user, sessionsRevoked: revoked }
}

export async function deleteUser(username, { hard = false } = {}) {
  const user = await User.findOne({ username: String(username).toLowerCase(), status: { $ne: 'deleted' } })
  if (!user) throw new Error('User not found.')
  preventCliSelfAction(user)
  await ensureAdminCanBeDeleted(user)
  const fields = baseUserFields(user)
  if (hard) {
    const ownedProjects = await Project.find({ owner: user._id, status: { $ne: 'archived' } }).select('title status').lean()
    if (ownedProjects.length) {
      throw new Error('Transfer ownership or archive every project owned by this user before hard deletion.')
    }
  }
  const sessionsRevoked = await revokeUserSessions(user, hard ? 'account_hard_deleted' : 'account_deleted')
  if (!hard) {
    user.status = 'deleted'
    user.deletedAt = new Date()
    user.email = `deleted+${user._id}@deleted.invalid`
    await user.save()
    await recordAccountEvent({ ...fields, type: 'user_deleted', reason: 'soft_delete' })
    await auditAdminAction('user_soft_deleted', user._id, { username: user.username, sessionsRevoked })
    return { hard: false, user }
  }

  const userId = user._id
  await Promise.all([
    Session.deleteMany({ user: userId }),
    Notification.deleteMany({ recipient: userId }),
    PortfolioItem.deleteMany({ owner: userId }),
    AiSuggestion.deleteMany({ user: userId }),
    AiEnhancementRun.deleteMany({ user: userId }),
    Project.updateMany({ 'members.user': userId }, { $pull: { members: { user: userId } } }),
    Feedback.updateMany({ author: userId }, { $set: { author: null } }),
    Feedback.updateMany({ recipient: userId }, { $set: { recipient: null } }),
    User.updateMany({ connections: userId }, { $pull: { connections: userId } }),
    LoginEvent.updateMany({ user: userId }, { $set: { user: null } }),
    AdminAuditLog.updateMany({ targetUser: userId }, { $set: { targetUser: null } }),
  ])
  await User.deleteOne({ _id: userId })
  await recordAccountEvent({
    user: null,
    username: fields.username,
    name: fields.name,
    identifier: fields.identifier,
    type: 'user_deleted',
    reason: 'hard_delete',
  })
  await auditAdminAction('user_hard_deleted', null, { username: fields.username, sessionsRevoked })
  return { hard: true }
}

export async function listUsers({ status, online = false, search = '' } = {}) {
  const filter = {}
  if (status) {
    if (!['active', 'suspended', 'deleted'].includes(status)) throw new Error('Invalid status filter.')
    filter.status = status
  }
  if (search) {
    const safeSearch = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 80)
    filter.$or = [
      { username: { $regex: safeSearch, $options: 'i' } },
      { displayName: { $regex: safeSearch, $options: 'i' } },
      { email: { $regex: safeSearch, $options: 'i' } },
    ]
  }
  const users = await User.find(filter)
    .select('username displayName email status lastLoginAt lastLogoutAt createdAt passwordChangedAt mustChangePassword failedAttempts passwordHash accessRole')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
  const onlineIds = new Set()
  if (online) {
    const sessions = await Session.find({
      user: { $in: users.map((user) => user._id) },
      revokedAt: null,
      expiresAt: { $gt: new Date() },
      lastSeenAt: { $gte: new Date(Date.now() - 2 * 60 * 1000) },
    }).distinct('user')
    for (const id of sessions) onlineIds.add(String(id))
  }
  return users.filter((user) => !online || onlineIds.has(String(user._id))).map((user) => ({
    username: user.username,
    name: user.displayName,
    email: user.email,
    status: user.status,
    online: onlineIds.has(String(user._id)),
    lastLoginAt: user.lastLoginAt,
    lastLogoutAt: user.lastLogoutAt,
    joined: user.createdAt,
    passwordSet: Boolean(user.passwordHash),
    passwordChangedAt: user.passwordChangedAt,
    mustChangePassword: Boolean(user.mustChangePassword),
    failedAttempts: user.failedAttempts || 0,
    accessRole: user.accessRole,
  }))
}

export async function userHistory({ username, limit = 50, from, to } = {}) {
  const query = {}
  if (username) {
    const user = await User.findOne({ username: String(username).toLowerCase() }).select('_id')
    if (!user) throw new Error('User not found. Hard-deleted users are available only in global history.')
    query.user = user._id
  }
  query.type = { $in: ['login', 'logout', 'failed_login', 'forced_logout', 'password_reset'] }
  if (from || to) {
    query.at = {}
    if (from) {
      const date = new Date(from)
      if (Number.isNaN(date.getTime())) throw new Error('Invalid --from date.')
      query.at.$gte = date
    }
    if (to) {
      const date = new Date(to)
      if (Number.isNaN(date.getTime())) throw new Error('Invalid --to date.')
      query.at.$lte = date
    }
  }
  return LoginEvent.find(query)
    .sort({ at: -1 })
    .limit(Math.min(Math.max(Number(limit) || 50, 1), 500))
    .populate('user', 'username displayName')
    .lean()
}

export async function activeSessions() {
  return Session.find({
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ lastSeenAt: -1 }).populate('user', 'username displayName status').lean()
}

export async function listReviews({ hidden = false } = {}) {
  return Feedback.find({ isHidden: Boolean(hidden) })
    .sort({ createdAt: -1 })
    .limit(500)
    .populate('author', 'username displayName')
    .populate('recipient', 'username displayName')
    .lean()
}

function validReviewId(id) {
  if (!mongoose.isValidObjectId(id)) throw new Error('Invalid review ID.')
}

export async function hideReview(id, reason) {
  validReviewId(id)
  const cleanReason = String(reason || '').trim().slice(0, 500)
  if (!cleanReason) throw new Error('A moderation reason is required.')
  const review = await Feedback.findByIdAndUpdate(id, {
    isHidden: true,
    moderationReason: cleanReason,
    moderatedBy: 'cli',
    moderatedAt: new Date(),
  }, { new: true })
  if (!review) throw new Error('Review not found.')
  await auditAdminAction('review_hidden', null, { reviewId: id, reason: cleanReason })
  return review
}

export async function restoreReview(id) {
  validReviewId(id)
  const review = await Feedback.findByIdAndUpdate(id, {
    isHidden: false,
    moderationReason: '',
    moderatedBy: 'cli',
    moderatedAt: new Date(),
  }, { new: true })
  if (!review) throw new Error('Review not found.')
  await auditAdminAction('review_restored', null, { reviewId: id })
  return review
}

export async function deleteReview(id) {
  validReviewId(id)
  const review = await Feedback.findByIdAndDelete(id)
  if (!review) throw new Error('Review not found.')
  await auditAdminAction('review_deleted', null, { reviewId: id })
  return review
}

export async function createAdminAuditLog(action = null) {
  const filter = action ? { action } : {}
  return AdminAuditLog.find(filter).sort({ at: -1 }).limit(200).populate('targetUser', 'username displayName').lean()
}
