import { Router } from 'express'
import { MenuItem } from '../models/index.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { publish } from '../middleware/realtime.js'
import { asyncHandler, HttpError, escapeRegex, validateId } from '../utils/http.js'

const router = Router()

router.get('/public', asyncHandler(async (_req, res) => {
  const items = await MenuItem.find({ available: true }).sort({ category: 1, name: 1 }).lean()
  res.json({ items })
}))

router.use(authenticate)

router.get('/', asyncHandler(async (req, res) => {
  const filter = {}
  if (req.query.available === 'true') filter.available = true
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const term = new RegExp(escapeRegex(req.query.search.trim()), 'i')
    filter.$or = [{ name: term }, { category: term }]
  }
  const items = await MenuItem.find(filter).sort({ category: 1, name: 1 }).lean()
  res.json({ items })
}))

router.post('/', allowRoles('admin'), asyncHandler(async (req, res) => {
  const { name, category, price, description = '' } = req.body
  if (typeof name !== 'string' || !name.trim()) throw new HttpError(400, 'Dish name is required')
  if (typeof category !== 'string' || !category.trim()) throw new HttpError(400, 'Category is required')
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, 'Price must be a non-negative number')
  const item = await MenuItem.create({ name: name.trim(), category: category.trim(), price, description })
  publish(req, 'menu:updated', { item })
  res.status(201).json({ item })
}))

router.patch('/:id', allowRoles('admin'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const allowed = ['name', 'category', 'description', 'price', 'available']
  const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)))
  if (!Object.keys(updates).length) throw new HttpError(400, 'Provide at least one menu field to update')
  if ('price' in updates && (!Number.isFinite(updates.price) || updates.price < 0)) throw new HttpError(400, 'Price must be a non-negative number')
  const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
  if (!item) throw new HttpError(404, 'Menu item not found')
  publish(req, 'menu:updated', { item })
  res.json({ item })
}))

router.delete('/:id', allowRoles('admin'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const item = await MenuItem.findByIdAndDelete(req.params.id)
  if (!item) throw new HttpError(404, 'Menu item not found')
  publish(req, 'menu:updated', { id: req.params.id, deleted: true })
  res.status(204).end()
}))

export default router
