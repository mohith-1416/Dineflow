import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from '../models/index.js'
import { config } from '../config.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { asyncHandler, HttpError } from '../utils/http.js'

const router = Router()
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role })

router.post('/login', asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  if (!email || !password) throw new HttpError(400, 'Email and password are required')

  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect')
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })
  res.json({ token, user: publicUser(user) })
}))

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }))

router.post('/staff', authenticate, allowRoles('admin'), asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body
  if (typeof name !== 'string' || name.trim().length < 2) throw new HttpError(400, 'Name must contain at least 2 characters')
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address')
  if (typeof password !== 'string' || password.length < 12) throw new HttpError(400, 'Password must be at least 12 characters')
  if (!['admin', 'waiter', 'kitchen'].includes(role)) throw new HttpError(400, 'Choose a valid staff role')

  const user = await User.create({ name: name.trim(), email, passwordHash: await bcrypt.hash(password, 12), role })
  res.status(201).json({ user: publicUser(user) })
}))

router.get('/staff', authenticate, allowRoles('admin'), asyncHandler(async (_req, res) => {
  const users = await User.find({ active: true }).sort({ name: 1 })
  res.json({ users: users.map(publicUser) })
}))

export default router
