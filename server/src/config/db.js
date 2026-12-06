import mongoose from 'mongoose'

let connectionPromise = null

export async function connectDB() {
  const uri = process.env.MONGODB_URI

  if (!uri?.trim()) {
    throw new Error('MONGODB_URI is not set.')
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri)
      .then(() => {
        console.log('MongoDB connected')
        return mongoose.connection
      })
      .catch((error) => {
        connectionPromise = null
        throw error
      })
  }

  return connectionPromise
}