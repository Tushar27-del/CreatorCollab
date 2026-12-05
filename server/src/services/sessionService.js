import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { Session } from '../models/index.js'
import { truncateIp } from '../utils/accountActivity.js'

function expirySeconds(value) {
  if (/^\d+$/.test(String(value || ''))) return Number(value)
  const match = String(value || '7d').match(/^(\d+)([smhd])$/)
  if (!match) return 7 * 24 * 60 * 60
  const units = { s: 1, m: 60, h: 3600, d: 86400 }
  return Number(match[1]) * units[match[2]]
}

export async function createUserSession(user, req) {
  const jti = randomUUID()
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d'
  const expiresAt = new Date(Date.now() + expirySeconds(expiresIn) * 1000)
  const token = jwt.sign({ id: String(user._id), jti }, process.env.JWT_SECRET, { expiresIn })
  await Session.create({
    user: user._id,
    jti,
    expiresAt,
    lastSeenAt: new Date(),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
    ipTruncated: truncateIp(req.ip || ''),
  })
  return token
}

export async function revokeSession(jti, reason) {
  if (!jti) return null
  return Session.findOneAndUpdate(
    { jti, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
    { new: true },
  )
}
