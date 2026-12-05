import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { scheduleEnhancement } from '../services/aiEnhancementService.js'
import { createUserSession, revokeSession } from '../services/sessionService.js'
import { recordAccountEvent } from '../utils/accountActivity.js'
import { Session } from '../models/index.js'

function safeUser(user) {
  const {
    passwordHash, __v, loginHistory, failedAttempts, deletedAt, isAdmin, ...rest
  } = user.toObject()
  return rest
}

export async function register(req, res) {
  try {
    const { displayName, username, email, password } = req.body
    if (!displayName || !username || !email || !password)
      return res.status(400).json({ message: 'All fields are required' })
    if (password.length < 8)
      return res.status(400).json({ message: 'Password must be at least 8 characters' })

    const exists = await User.findOne({ $or: [{ email }, { username }] })
    if (exists) return res.status(409).json({ message: 'Email or username already taken' })

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({ displayName, username, email, passwordHash })
    const token = await createUserSession(user, req)
    await recordAccountEvent({
      user: user._id,
      username: user.username,
      name: user.displayName,
      identifier: user.email,
      type: 'user_created',
      ipTruncated: req.ip,
      userAgent: req.headers['user-agent'],
    })
    scheduleEnhancement(user._id)
    res.status(201).json({ token, user: safeUser(user) })
  } catch {
    res.status(500).json({ message: 'Registration failed. Please try again.' })
  }
}

export async function login(req, res) {
  try {
    const { identifier: submittedIdentifier, email, password } = req.body
    const loginIdentifier = submittedIdentifier ?? email
    if (typeof loginIdentifier !== 'string' || !loginIdentifier.trim() ||
      typeof password !== 'string' || !password)
      return res.status(400).json({ message: 'Email and password are required' })

    const identifier = loginIdentifier.trim().toLowerCase()
    const userQuery = identifier.includes('@') ? { email: identifier } : { username: identifier }
    const user = await User.findOne(userQuery).select('+passwordHash')
    const userAgent = req.headers['user-agent'] || ''
    const match = user ? await bcrypt.compare(password, user.passwordHash) : false

    if (!user || !match || user.status !== 'active') {
      if (user) await User.updateOne({ _id: user._id }, { $inc: { failedAttempts: 1 } })
      await recordAccountEvent({
        user: user?._id || null,
        username: user?.username || '',
        name: user?.displayName || '',
        identifier,
        type: 'failed_login',
        reason: user?.status !== 'active' ? 'account_unavailable' : 'invalid_credentials',
        ipTruncated: req.ip,
        userAgent,
      })
      return res.status(401).json({ message: 'Invalid credentials or unavailable account' })
    }

    const token = await createUserSession(user, req)
    user.lastLoginAt = new Date()
    user.failedAttempts = 0
    try {
      await user.save()
    } catch (error) {
      console.error(`Login metadata update failed: ${error.message}`)
    }
    try {
      await recordAccountEvent({
        user: user._id,
        username: user.username,
        name: user.displayName,
        identifier: user.email,
        type: 'login',
        ipTruncated: req.ip,
        userAgent,
      })
    } catch (error) {
      console.error(`Login activity recording failed: ${error.message}`)
    }
    res.json({ token, user: safeUser(user) })
  } catch (error) {
    console.error(`Login request failed: ${error.message}`)
    res.status(500).json({ message: 'Login failed. Please try again.' })
  }
}

export async function me(req, res) {
  res.json({ user: req.user })
}

export async function logout(req, res) {
  try {
    await revokeSession(req.authJti, 'user_logout')
    await User.updateOne({ _id: req.user._id }, { $set: { lastLogoutAt: new Date() } })
    await recordAccountEvent({
      user: req.user._id,
      username: req.user.username,
      name: req.user.displayName,
      identifier: req.user.email,
      type: 'logout',
      ipTruncated: req.ip,
      userAgent: req.headers['user-agent'],
    })
    res.json({ message: 'Logged out' })
  } catch {
    res.status(500).json({ message: 'Could not log out. Please try again.' })
  }
}

export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' ||
      newPassword.length < 12 || !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      return res.status(400).json({ message: 'Use a new password with at least 12 characters, including upper/lowercase letters, a number, and a symbol.' })
    }
    const user = await User.findById(req.user._id).select('+passwordHash')
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({ message: 'Current password is incorrect.' })
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12)
    user.passwordChangedAt = new Date()
    user.mustChangePassword = false
    await user.save()
    const existingSessions = await Session.find({ user: user._id, revokedAt: null, jti: { $ne: req.authJti } }).select('_id')
    await Session.updateMany(
      { user: user._id, revokedAt: null, jti: { $ne: req.authJti } },
      { $set: { revokedAt: new Date(), revokedReason: 'password_changed' } },
    )
    for (const session of existingSessions) {
      await recordAccountEvent({
        user: user._id,
        username: user.username,
        name: user.displayName,
        identifier: user.email,
        type: 'forced_logout',
        reason: 'password_changed',
      })
    }
    res.json({ message: 'Password changed. Other sessions were signed out.' })
  } catch {
    res.status(500).json({ message: 'Could not change password. Please try again.' })
  }
}
