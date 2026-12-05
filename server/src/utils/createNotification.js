import { Notification } from '../models/index.js'

/**
 * Create a notification and return it.
 * Does not throw — notification failure should not break the main flow.
 */
export async function createNotification({ recipient, type, title, body = '', relatedEntityType = null, relatedEntityId = null }) {
  try {
    return await Notification.create({ recipient, type, title, body, relatedEntityType, relatedEntityId })
  } catch (err) {
    console.error('createNotification failed:', err.message)
    return null
  }
}
