import { mkdir, rename, stat, appendFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = path.dirname(fileURLToPath(import.meta.url))
const logPath = path.join(directory, 'database-logs.log')
const MAX_BYTES = 5 * 1024 * 1024
const RETAINED_FILES = 5
let writeQueue = Promise.resolve()

const eventNotes = {
  login: 'Successful sign-in',
  logout: 'User signed out',
  failed_login: 'Sign-in failed',
  user_created: 'Account created',
  user_deleted: 'Account deleted',
  user_suspended: 'Account suspended',
  forced_logout: 'Sessions revoked',
  password_reset: 'Password reset; temporary password not logged',
  user_activated: 'Account activated',
}

function deviceLabel(userAgent = '') {
  const browser = /Edg\//i.test(userAgent) ? 'Edge'
    : /Chrome\//i.test(userAgent) ? 'Chrome'
      : /Firefox\//i.test(userAgent) ? 'Firefox'
        : /Safari\//i.test(userAgent) ? 'Safari'
          : 'Unknown browser'
  const platform = /Android/i.test(userAgent) ? 'Android'
    : /iPhone|iPad/i.test(userAgent) ? 'iOS'
      : /Windows/i.test(userAgent) ? 'Windows'
        : /Mac OS/i.test(userAgent) ? 'macOS'
          : /Linux/i.test(userAgent) ? 'Linux'
            : 'unknown device'
  return `${browser} on ${platform}`.slice(0, 80)
}

function safeText(value, maxLength = 100) {
  return String(value || '').replace(/[\r\n]/g, ' ').slice(0, maxLength)
}

export function describeAccountEvent(event) {
  const description = eventNotes[event.type] || 'Account activity'
  const reason = safeText(event.reason, 100)
  return reason ? `${description} (${reason})` : description
}

async function rotateIfNeeded(lineBytes) {
  let currentSize = 0
  try {
    currentSize = (await stat(logPath)).size
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (currentSize + lineBytes < MAX_BYTES) return

  const oldest = path.join(directory, `database-logs.${RETAINED_FILES - 1}.log`)
  try { await unlink(oldest) } catch (error) { if (error.code !== 'ENOENT') throw error }
  for (let index = RETAINED_FILES - 2; index >= 1; index -= 1) {
    try {
      await rename(
        path.join(directory, `database-logs.${index}.log`),
        path.join(directory, `database-logs.${index + 1}.log`),
      )
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }
  try { await rename(logPath, path.join(directory, 'database-logs.1.log')) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export function createDatabaseLogLine(event) {
  const safeEvent = {
    at: new Date(event.at || Date.now()).toISOString(),
    type: safeText(event.type, 40),
    user: safeText(event.username, 80),
    name: safeText(event.name, 100),
    note: describeAccountEvent(event),
    ip: safeText(event.ipTruncated, 64),
    device: deviceLabel(event.userAgent),
  }
  if (event.reason) safeEvent.reason = safeText(event.reason, 100)
  return `${JSON.stringify(safeEvent)}\n`
}

export function writeDatabaseLog(event) {
  const line = createDatabaseLogLine(event)
  writeQueue = writeQueue.then(async () => {
    await mkdir(directory, { recursive: true })
    await rotateIfNeeded(Buffer.byteLength(line))
    await appendFile(logPath, line, { encoding: 'utf8', mode: 0o600 })
  })
  return writeQueue
}

export { logPath }
