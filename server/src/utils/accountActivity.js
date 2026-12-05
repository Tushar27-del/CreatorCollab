import { LoginEvent } from '../models/index.js'
import { writeDatabaseLog } from '../../database-logs/logWriter.js'

export function truncateIp(ip = '') {
  const value = String(ip).trim()
  if (value.includes('.')) {
    const parts = value.split('.')
    if (parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part))) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0`
    }
  }
  if (value.includes(':')) return `${value.split(':').slice(0, 4).join(':')}::/64`
  return value ? 'unknown' : ''
}

export function maskIdentifier(identifier = '') {
  const value = String(identifier).trim()
  const atIndex = value.indexOf('@')
  if (atIndex > 0) {
    const local = value.slice(0, atIndex)
    const domain = value.slice(atIndex + 1)
    return `${local[0]}***@${domain}`.slice(0, 254)
  }
  if (!value) return ''
  return `${value[0]}***`.slice(0, 80)
}

export async function recordAccountEvent({
  user = null,
  username = '',
  name = '',
  identifier = '',
  type,
  reason = '',
  ipTruncated = '',
  userAgent = '',
  at = new Date(),
}) {
  const safeReason = String(reason).replace(/[\r\n]/g, ' ').slice(0, 160)
  const event = await LoginEvent.create({
    user,
    identifierMasked: maskIdentifier(identifier),
    type,
    reason: safeReason,
    at,
    ipTruncated: truncateIp(ipTruncated),
    userAgent: String(userAgent).slice(0, 300),
  })
  try {
    await writeDatabaseLog({
      at,
      type,
      username,
      name,
      ipTruncated: truncateIp(ipTruncated),
      userAgent,
      reason: safeReason,
    })
  } catch (error) {
    console.error(`Database log file write failed for ${type}: ${error.message}`)
  }
  return event
}
