import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import path from 'path'
import { fileURLToPath } from 'url'

import { connectDB } from './config/db.js'
import authRoutes from './routes/auth.js'
import dashboardRoutes from './routes/dashboard.js'
import userRoutes from './routes/users.js'
import workSampleRoutes from './routes/workSamples.js'
import projectRoutes from './routes/projects.js'
import { taskRouter, requestRouter, notificationRouter } from './routes/tasks.js'
import messageRoutes from './routes/messages.js'
import { feedbackRouter, portfolioRouter, userFeedbackRouter } from './routes/feedback.js'
import skillRoutes from './routes/skills.js'
import recommendationRoutes from './routes/recommendations.js'
import chatbotRoutes from './routes/chatbot.js'
import adminRoutes from './routes/admin.js'
import resumeRoutes from './routes/resume.js'
import aiRoutes from './routes/ai.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

app.use('/uploads/videos', express.static(path.resolve(__dirname, '../uploads/videos')))
app.use('/uploads/work-samples', express.static(path.resolve(__dirname, '../uploads/work-samples')))

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}))

app.use(express.json({ limit: '1mb' }))

// Ensure MongoDB is connected before handling API requests.
app.use(async (_req, res, next) => {
  try {
    await connectDB()
    next()
  } catch (error) {
    console.error('Database connection failed:', error.message)
    res.status(503).json({ message: 'Database temporarily unavailable' })
  }
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: 'Too many requests, try again later' },
})

app.get('/api/v1/health', (_, res) => res.json({ status: 'ok' }))

app.use('/api/v1/auth', authLimiter, authRoutes)
app.use('/api/v1/dashboard', dashboardRoutes)
app.use('/api/v1/users', workSampleRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/projects', projectRoutes)
app.use('/api/v1/tasks', taskRouter)
app.use('/api/v1/requests', requestRouter)
app.use('/api/v1/notifications', notificationRouter)
app.use('/api/v1/projects', messageRoutes)
app.use('/api/v1/projects', feedbackRouter)
app.use('/api/v1/portfolio', portfolioRouter)
app.use('/api/v1/feedback', userFeedbackRouter)
app.use('/api/v1/skills', skillRoutes)
app.use('/api/v1/recommendations', recommendationRoutes)
app.use('/api/v1/chatbot', chatbotRoutes)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/v1/resume', resumeRoutes)
app.use('/api/v1/ai', aiRoutes)

app.use((_, res) => res.status(404).json({ message: 'Route not found' }))

app.use((err, _req, res, _next) => {
  console.error(`Request failed: ${err.name || 'Error'} (${err.status || 500})`)
  res.status(500).json({ message: 'Internal server error' })
})

export default app
