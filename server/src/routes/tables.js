import { Router } from 'express'
import { DiningTable, Order } from '../models/index.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { publish } from '../middleware/realtime.js'
import { asyncHandler, HttpError, validateId } from '../utils/http.js'

const router = Router()
router.use(authenticate)

router.get('/', asyncHandler(async (_req, res) => {
  const [items, orders] = await Promise.all([
    DiningTable.find().populate('currentOrder', 'createdAt').sort({ number: 1 }).lean(),
    Order.find({ status: { $in: ['pending', 'preparing', 'ready'] } }).select('table createdAt').lean(),
  ])
  const orderByTable = new Map(orders.map((order) => [String(order.table), order]))
  res.json({
    tables: items.map((table) => ({
      ...table,
      occupiedSince: orderByTable.get(String(table._id))?.createdAt || null,
    })),
  })
}))

router.post('/', allowRoles('admin'), asyncHandler(async (req, res) => {
  const { number, capacity } = req.body
  if (typeof number !== 'string' || !number.trim()) throw new HttpError(400, 'Table number is required')
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) throw new HttpError(400, 'Capacity must be between 1 and 30')
  const table = await DiningTable.create({ number: number.trim(), capacity })
  publish(req, 'table:updated', { table })
  res.status(201).json({ table })
}))

router.patch('/:id/status', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const allowedStatuses = ['available', 'reserved', 'occupied', 'cleaning']
  if (!allowedStatuses.includes(req.body.status)) throw new HttpError(400, 'Choose a valid table status')
  const table = await DiningTable.findById(req.params.id)
  if (!table) throw new HttpError(404, 'Table not found')
  if (table.currentOrder && req.body.status !== 'occupied') throw new HttpError(409, 'Pay the active order before changing this table')
  table.status = req.body.status
  await table.save()
  publish(req, 'table:updated', { table })
  res.json({ table })
}))

export default router
