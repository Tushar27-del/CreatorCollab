import 'dotenv/config'
import { createServer } from 'http'
import { Server } from 'socket.io'
import app from './app.js'
import { connectDB } from './config/db.js'
import { configureCloudinary } from './config/cloudinary.js'
import { configureSocket } from './socket/index.js'
import { migrateLegacyAccountData } from './services/accountMigrations.js'
import { validateEnvironment } from './config/env.js'

validateEnvironment()
configureCloudinary()

const httpServer = createServer(app)

const io = new Server(httpServer, {
  path: '/api/socket.io/',
  transports: ['websocket'],
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  },
})

app.set('io', io)
configureSocket(io)

const PORT = process.env.PORT || 5000

connectDB()
  .then(migrateLegacyAccountData)
  .then(() => {
    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
    })
  })
  .catch((error) => {
    console.error('DB connection failed:', error)
    process.exit(1)
  })