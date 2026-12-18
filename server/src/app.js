import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { config } from './config.js'
import authRoutes from './routes/auth.js'
import dashboardRoutes from './routes/dashboard.js'
import inventoryRoutes from './routes/inventory.js'
import menuRoutes from './routes/menu.js'
import orderRoutes from './routes/orders.js'
import reservationRoutes from './routes/reservations.js'
import tableRoutes from './routes/tables.js'
import { handleError } from './utils/http.js'

export function createApp(io) {
  const app = express()
  app.set('io', io)
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: config.clientOrigin.split(',').map((origin) => origin.trim()), credentials: false }))
  app.use(express.json({ limit: '100kb' }))
  app.use((req, _res, next) => {
    req.body ??= {}
    next()
  })

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'dineflow-api' }))
  app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }))
  app.use('/api/auth', authRoutes)
  app.use('/api/dashboard', dashboardRoutes)
  app.use('/api/menu', menuRoutes)
  app.use('/api/tables', tableRoutes)
  app.use('/api/reservations', reservationRoutes)
  app.use('/api/orders', orderRoutes)
  app.use('/api/inventory', inventoryRoutes)
  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }))
  app.use(handleError)
  return app
}
