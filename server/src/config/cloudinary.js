import { v2 as cloudinary } from 'cloudinary'

const CLOUDINARY_ENV_KEYS = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
]
let cloudinaryConfigured = false

export function configureCloudinary() {
  const missing = CLOUDINARY_ENV_KEYS.filter((key) => !process.env[key]?.trim())
  if (missing.length) {
    cloudinaryConfigured = false
    console.info('Cloudinary is not configured; video uploads will use local storage.')
    return false
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
  cloudinaryConfigured = true
  return true
}

/**
 * Upload a file buffer to Cloudinary.
 * @param {Buffer} buffer
 * @param {string} folder  e.g. 'creatorcollab/avatars'
 * @returns {Promise<Object>} Cloudinary upload result
 */
export async function uploadToCloudinary(buffer, folder = 'creatorcollab', options = {}) {
  if (!cloudinaryConfigured) {
    const missing = CLOUDINARY_ENV_KEYS.filter((key) => !process.env[key]?.trim())
    if (missing.length) {
      const error = new Error(
        `Cloudinary is not configured. Set ${missing.join(', ')} in server/.env and restart the server.`
      )
      error.code = 'CLOUDINARY_NOT_CONFIGURED'
      throw error
    }
    configureCloudinary()
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'auto', ...options },
      (err, result) => {
        if (err) return reject(err)
        resolve(result)
      }
    )
    stream.end(buffer)
  })
}

export async function deleteFromCloudinary(publicId, resourceType) {
  if (!cloudinaryConfigured && !configureCloudinary()) {
    const error = new Error(
      `Cloudinary is not configured. Set ${CLOUDINARY_ENV_KEYS.join(', ')} in server/.env and restart the server.`
    )
    error.code = 'CLOUDINARY_NOT_CONFIGURED'
    throw error
  }

  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType })
}
