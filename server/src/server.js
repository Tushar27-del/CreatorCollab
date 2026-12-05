import 'dotenv/config'
import { createServer } from 'http'
import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import app from './app.js'
import { connectDB } from './config/db.js'
import { configureCloudinary } from './config/cloudinary.js'
import { Message } from './models/index.js'
import Project from './models/Project.js'
import { Session } from './models/index.js'
import User from './models/User.js'
import { migrateLegacyAccountData } from './services/accountMigrations.js'

for (const name of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[name]?.trim()) {
    throw new Error(`${name} is not set. Copy server/.env.example to server/.env and fill in your own values.`)
  }
}

configureCloudinary()

const httpServer = createServer(app)

const io = new Server(httpServer, {
  cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true },
})
app.set('io', io)

// Socket.IO auth middleware
io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token
  if (!token) return next(new Error('Not authenticated'))
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const [user, session] = await Promise.all([
      User.findById(payload.id).select('status'),
      Session.findOne({ user: payload.id, jti: payload.jti, revokedAt: null, expiresAt: { $gt: new Date() } }).select('_id'),
    ])
    if (!user || user.status !== 'active' || !session) return next(new Error('Session expired or revoked'))
    socket.user = payload
    next()
  } catch {
    next(new Error('Invalid token'))
  }
})

io.on('connection', (socket) => {
  socket.join(`user:${socket.user.id}`)

  socket.on('project:join', async ({ projectId }) => {
    try {
      if (!await Session.exists({ user: socket.user.id, jti: socket.user.jti, revokedAt: null, expiresAt: { $gt: new Date() } })) {
        socket.disconnect(true)
        return
      }
      const project = await Project.findById(projectId)
      if (!project) return socket.emit('message:error', { message: 'Project not found' })
      const isMember = project.members.some((m) => m.user.equals(socket.user.id)) || project.owner.equals(socket.user.id)
      if (!isMember) return socket.emit('message:error', { message: 'Not a member' })
      socket.join(String(project._id))
      socket.emit('project:joined', { projectId: String(project._id) })
    } catch {
      socket.emit('message:error', { message: 'Failed to join room' })
    }
  })

  socket.on('message:send', async ({ projectId, content }, acknowledge = () => {}) => {
    try {
      if (!await Session.exists({ user: socket.user.id, jti: socket.user.jti, revokedAt: null, expiresAt: { $gt: new Date() } })) {
        socket.disconnect(true)
        acknowledge({ ok: false, message: 'Session expired or revoked.' })
        return
      }
      if (!content?.trim()) {
        acknowledge({ ok: false, message: 'Message content is required.' })
        return
      }
      const project = await Project.findById(projectId)
      if (!project) {
        acknowledge({ ok: false, message: 'Project not found.' })
        return
      }
      const isMember = project.members.some((m) => m.user.equals(socket.user.id)) || project.owner.equals(socket.user.id)
      if (!isMember) {
        acknowledge({ ok: false, message: 'Not a member of this project.' })
        return
      }

      const msg = await Message.create({ project: project._id, sender: socket.user.id, content: content.trim() })
      await msg.populate('sender', 'displayName username avatarUrl')
      io.to(String(project._id)).emit('message:new', msg)
      acknowledge({ ok: true, messageId: msg._id })
    } catch (err) {
      console.error('Realtime message error:', err)
      acknowledge({ ok: false, message: 'Failed to send message.' })
    }
  })
})

const PORT = process.env.PORT || 5000

connectDB()
  .then(migrateLegacyAccountData)
  .then(() => httpServer.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((err) => { console.error('DB connection failed:', err); process.exit(1) })
