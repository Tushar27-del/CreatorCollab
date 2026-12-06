import jwt from 'jsonwebtoken'
import { Message, Session } from '../models/index.js'
import Project from '../models/Project.js'
import User from '../models/User.js'
import { connectDB } from '../config/db.js'

export function configureSocket(io) {
  io.use(async (socket, next) => {
    try {
      await connectDB()

      const token = socket.handshake.auth?.token
      if (!token) return next(new Error('Not authenticated'))

      const payload = jwt.verify(token, process.env.JWT_SECRET)

      const [user, session] = await Promise.all([
        User.findById(payload.id).select('status'),
        Session.findOne({
          user: payload.id,
          jti: payload.jti,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        }).select('_id'),
      ])

      if (!user || user.status !== 'active' || !session) {
        return next(new Error('Session expired or revoked'))
      }

      socket.user = payload
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`)

    socket.on('project:join', async (payload = {}) => {
      try {
        await connectDB()

        const { projectId } = payload
        if (!projectId) {
          return socket.emit('message:error', { message: 'Project ID is required' })
        }

        const validSession = await Session.exists({
          user: socket.user.id,
          jti: socket.user.jti,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        })

        if (!validSession) {
          socket.disconnect(true)
          return
        }

        const project = await Project.findById(projectId)
        if (!project) {
          return socket.emit('message:error', { message: 'Project not found' })
        }

        const isMember =
          project.members.some((member) => String(member.user) === socket.user.id) ||
          String(project.owner) === socket.user.id

        if (!isMember) {
          return socket.emit('message:error', { message: 'Not a member' })
        }

        socket.join(String(project._id))
        socket.emit('project:joined', { projectId: String(project._id) })
      } catch (error) {
        console.error('Socket project join failed:', error.message)
        socket.emit('message:error', { message: 'Failed to join room' })
      }
    })

    socket.on('message:send', async (payload = {}, acknowledge = () => {}) => {
      const ack = typeof acknowledge === 'function' ? acknowledge : () => {}

      try {
        await connectDB()

        const { projectId, content } = payload

        const validSession = await Session.exists({
          user: socket.user.id,
          jti: socket.user.jti,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        })

        if (!validSession) {
          socket.disconnect(true)
          return ack({ ok: false, message: 'Session expired or revoked.' })
        }

        if (typeof content !== 'string' || !content.trim()) {
          return ack({ ok: false, message: 'Message content is required.' })
        }

        if (!projectId) {
          return ack({ ok: false, message: 'Project ID is required.' })
        }

        const project = await Project.findById(projectId)
        if (!project) {
          return ack({ ok: false, message: 'Project not found.' })
        }

        const isMember =
          project.members.some((member) => String(member.user) === socket.user.id) ||
          String(project.owner) === socket.user.id

        if (!isMember) {
          return ack({ ok: false, message: 'Not a member of this project.' })
        }

        const msg = await Message.create({
          project: project._id,
          sender: socket.user.id,
          content: content.trim(),
        })

        await msg.populate('sender', 'displayName username avatarUrl')

        io.to(String(project._id)).emit('message:new', msg)
        ack({ ok: true, messageId: msg._id })
      } catch (error) {
        console.error('Realtime message error:', error)
        ack({ ok: false, message: 'Failed to send message.' })
      }
    })
  })
}
