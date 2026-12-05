import User from '../models/User.js'
import { LoginEvent } from '../models/index.js'
import { maskIdentifier, truncateIp } from '../utils/accountActivity.js'

export async function migrateLegacyAccountData() {
  await User.collection.updateMany(
    { isAdmin: true, accessRole: { $exists: false } },
    { $set: { accessRole: 'admin' } },
  )

  const users = await User.collection.find(
    { loginHistory: { $exists: true, $ne: [] } },
    { projection: { email: 1, loginHistory: 1 } },
  ).toArray()
  for (const user of users) {
    const operations = (user.loginHistory || []).map((entry, index) => {
      const at = entry.date ? new Date(entry.date) : new Date(0)
      const type = entry.status === 'success' ? 'login' : 'failed_login'
      const legacyKey = `${user._id}:${at.getTime()}:${index}`
      return {
        updateOne: {
          filter: { legacyKey },
          update: {
            $setOnInsert: {
              user: user._id,
              identifierMasked: maskIdentifier(user.email),
              type,
              reason: 'migrated_legacy_history',
              at,
              ipTruncated: truncateIp(entry.ip),
              userAgent: String(entry.userAgent || '').slice(0, 300),
              legacyKey,
            },
          },
          upsert: true,
        },
      }
    })
    if (operations.length) await LoginEvent.bulkWrite(operations, { ordered: false })
    await User.collection.updateOne({ _id: user._id }, { $unset: { loginHistory: '' } })
  }
}
