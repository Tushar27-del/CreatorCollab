import 'dotenv/config'
import { createServer } from 'http'
import { Server } from 'socket.io'
import app from '../src/app.js'
import { configureSocket } from '../src/socket/index.js'
import { configureCloudinary } from '../src/config/cloudinary.js'
import { validateEnvironment } from '../src/config/env.js'

validateEnvironment()
configureCloudinary()

const httpServer = createServer(app)

const io = new Server(httpServer, {
  path: '/api/socket.io/',
  transports: ['websocket'],
  cors: {
    origin: process.env.CLIENT_URL,
    credentials: true,
  },
})

app.set('io', io)
configureSocket(io)

export default httpServer