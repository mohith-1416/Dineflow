import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { DiningTable, Reservation } from '../models/index.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { publish } from '../middleware/realtime.js'
import { asyncHandler, HttpError, validateId } from '../utils/http.js'

const router = Router()
const reservationCode = () => randomBytes(8).toString('hex').toUpperCase()

router.post('/', asyncHandler(async (req, res) => {
  const { name, email = '', phone = '', partySize, startsAt } = req.body
  const date = new Date(startsAt)
  if (typeof name !== 'string' || name.trim().length < 2) throw new HttpError(400, 'Enter the guest name')
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 30) throw new HttpError(400, 'Party size must be between 1 and 30')
  if (!startsAt || Number.isNaN(date.getTime()) || date <= new Date()) throw new HttpError(400, 'Choose a future reservation time')
  if (email && (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new HttpError(400, 'Enter a valid email address')

  const reservation = await Reservation.create({
    code: reservationCode(), name: name.trim(), email, phone, partySize, startsAt: date,
  })
  publish(req, 'reservation:updated', { reservation })
  res.status(201).json({ reservation })
}))

router.get('/lookup/:code', asyncHandler(async (req, res) => {
  const reservation = await Reservation.findOne({ code: req.params.code.toUpperCase() }).populate('table', 'number')
  if (!reservation) throw new HttpError(404, 'Reservation not found')
  res.json({ reservation })
}))

router.delete('/lookup/:code', asyncHandler(async (req, res) => {
  const reservation = await Reservation.findOne({ code: req.params.code.toUpperCase() })
  if (!reservation) throw new HttpError(404, 'Reservation not found')
  if (reservation.status !== 'confirmed') throw new HttpError(409, 'Only confirmed reservations can be cancelled')
  reservation.status = 'cancelled'
  await reservation.save()
  if (reservation.table) await DiningTable.findByIdAndUpdate(reservation.table, { status: 'available' })
  publish(req, 'reservation:updated', { reservation })
  res.json({ reservation })
}))

router.use(authenticate)

router.get('/', asyncHandler(async (req, res) => {
  const statuses = ['confirmed', 'seated', 'cancelled', 'completed']
  const filter = typeof req.query.status === 'string' && statuses.includes(req.query.status)
    ? { status: req.query.status }
    : { status: { $in: ['confirmed', 'seated'] } }
  const reservations = await Reservation.find(filter).populate('table', 'number').sort({ startsAt: 1 }).limit(200).lean()
  res.json({ reservations })
}))

router.patch('/:id/status', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const transitions = { confirmed: ['seated', 'cancelled'], seated: ['completed'], cancelled: [], completed: [] }
  const reservation = await Reservation.findById(req.params.id)
  if (!reservation) throw new HttpError(404, 'Reservation not found')
  if (!transitions[reservation.status].includes(req.body.status)) throw new HttpError(409, `Cannot move a ${reservation.status} reservation to ${req.body.status}`)

  if (req.body.status === 'seated') {
    if (!req.body.tableId) throw new HttpError(400, 'Select a table before seating the guest')
    validateId(req.body.tableId, 'table id')
    const table = await DiningTable.findById(req.body.tableId)
    if (!table || table.capacity < reservation.partySize || !['available', 'reserved'].includes(table.status)) {
      throw new HttpError(409, 'That table is unavailable or too small for this party')
    }
    reservation.table = table.id
    table.status = 'occupied'
    await table.save()
    publish(req, 'table:updated', { table })
  }
  if (req.body.status === 'cancelled' && reservation.table) {
    await DiningTable.findByIdAndUpdate(reservation.table, { status: 'available' })
  }
  reservation.status = req.body.status
  await reservation.save()
  publish(req, 'reservation:updated', { reservation })
  res.json({ reservation })
}))

export default router
