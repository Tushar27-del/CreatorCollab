const REQUIRED_ENVIRONMENT_VARIABLES = ['MONGODB_URI', 'JWT_SECRET']
const CLOUDINARY_ENVIRONMENT_VARIABLES = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
]

function isPlaceholder(value) {
  return /<[^>]+>|your_[a-z0-9_]+_here|change.?me|example/i.test(value)
}

export function validateEnvironment(env = process.env) {
  for (const name of REQUIRED_ENVIRONMENT_VARIABLES) {
    if (!env[name]?.trim()) {
      throw new Error(`${name} is not set. Copy server/.env.example to server/.env and fill in your own values.`)
    }
  }

  if (env.NODE_ENV !== 'production') return

  if (env.JWT_SECRET.length < 32 || isPlaceholder(env.JWT_SECRET)) {
    throw new Error('Production JWT_SECRET must be a non-placeholder value of at least 32 characters.')
  }

  let clientUrl
  try {
    clientUrl = new URL(env.CLIENT_URL)
  } catch {
    throw new Error('Production CLIENT_URL must be a valid HTTPS origin.')
  }
  if (
    clientUrl.protocol !== 'https:'
    || clientUrl.origin !== env.CLIENT_URL
    || ['localhost', '127.0.0.1', '::1'].includes(clientUrl.hostname)
  ) {
    throw new Error('Production CLIENT_URL must be a public HTTPS origin without a path.')
  }

  const missingCloudinary = CLOUDINARY_ENVIRONMENT_VARIABLES.filter((name) => (
    !env[name]?.trim() || isPlaceholder(env[name])
  ))
  if (missingCloudinary.length) {
    throw new Error(`Production uploads require valid ${missingCloudinary.join(', ')} values.`)
  }

  if (isPlaceholder(env.MONGODB_URI)) {
    throw new Error('Production MONGODB_URI must be a real database connection string.')
  }
}
