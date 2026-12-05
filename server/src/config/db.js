import mongoose from 'mongoose'

export async function connectDB() {
  const uri = process.env.MONGODB_URI
  if (!uri?.trim()) {
    throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env and fill in your own values.')
  }
  await mongoose.connect(uri)
  console.log('MongoDB connected')
}
