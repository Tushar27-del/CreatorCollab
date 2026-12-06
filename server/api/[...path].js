import 'dotenv/config'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'
import { configureCloudinary } from '../src/config/cloudinary.js'
import { validateEnvironment } from '../src/config/env.js'

let initializationPromise

async function initialize() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      validateEnvironment()
      configureCloudinary()
      await connectDB()
    })().catch((error) => {
      initializationPromise = null
      throw error
    })
  }

  return initializationPromise
}

export default async function handler(req, res) {
  try {
    await initialize()
    return app(req, res)
  } catch (error) {
    console.error('Backend initialization failed:', error.message)
    return res.status(500).json({ message: 'Backend initialization failed' })
  }
}