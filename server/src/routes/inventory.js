import { Router } from 'express'
import { InventoryItem } from '../models/index.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { publish } from '../middleware/realtime.js'
import { asyncHandler, HttpError, validateId } from '../utils/http.js'

const router = Router()
router.use(authenticate, allowRoles('admin'))

router.get('/', asyncHandler(async (_req, res) => {
  const items = await InventoryItem.find().sort({ name: 1 }).lean()
  res.json({ items })
}))

router.post('/', asyncHandler(async (req, res) => {
  const { name, quantity, unit, unitCost = 0, reorderLevel } = req.body
  if (typeof name !== 'string' || !name.trim()) throw new HttpError(400, 'Inventory item name is required')
  if (typeof unit !== 'string' || !unit.trim()) throw new HttpError(400, 'Unit is required')
  if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(unitCost) || unitCost < 0 || !Number.isFinite(reorderLevel) || reorderLevel < 0) {
    throw new HttpError(400, 'Quantity, unit cost, and reorder level must be non-negative numbers')
  }
  const item = await InventoryItem.create({ name: name.trim(), quantity, unit: unit.trim(), unitCost, reorderLevel })
  publish(req, 'inventory:updated', { item })
  res.status(201).json({ item })
}))

router.patch('/:id', asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const allowed = ['name', 'quantity', 'unit', 'unitCost', 'reorderLevel']
  const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)))
  if (!Object.keys(updates).length) throw new HttpError(400, 'Provide at least one inventory field to update')
  if (['quantity', 'unitCost', 'reorderLevel'].some((key) => key in updates && (!Number.isFinite(updates[key]) || updates[key] < 0))) {
    throw new HttpError(400, 'Quantity, unit cost, and reorder level must be non-negative numbers')
  }
  const item = await InventoryItem.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
  if (!item) throw new HttpError(404, 'Inventory item not found')
  publish(req, 'inventory:updated', { item })
  res.json({ item })
}))

router.delete('/:id', asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const item = await InventoryItem.findByIdAndDelete(req.params.id)
  if (!item) throw new HttpError(404, 'Inventory item not found')
  publish(req, 'inventory:updated', { id: req.params.id, deleted: true })
  res.status(204).end()
}))

export default router
