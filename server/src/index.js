import { createServer } from 'node:http'
import jwt from 'jsonwebtoken'
import { Server } from 'socket.io'
import { createApp } from './app.js'
import { config, validateConfig } from './config.js'
import { closeDatabase, connectDatabase } from './db.js'
import { User } from './models/index.js'

validateConfig()
try {
  await connectDatabase()
} catch (error) {
  console.error(`Dineflow API could not start: ${error.message}`)
  process.exit(1)
}

const httpServer = createServer()
const io = new Server(httpServer, {
  cors: { origin: config.clientOrigin.split(',').map((origin) => origin.trim()) },
})
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token
    if (typeof token !== 'string') return next(new Error('Authentication required'))
    const payload = jwt.verify(token, config.jwtSecret)
    const user = await User.findById(payload.sub).select('_id active')
    if (!user || !user.active) return next(new Error('Authentication required'))
    socket.data.userId = user.id
    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new Error('Authentication required'))
    }
    return next(error)
  }
})

const app = createApp(io)
httpServer.on('request', app)
httpServer.listen(config.port, () => console.log(`Dineflow API listening on http://localhost:${config.port}`))

async function shutdown(signal) {
  console.log(`${signal} received; closing Dineflow API`)
  io.close()
  httpServer.close()
  await closeDatabase()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
