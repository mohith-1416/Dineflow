import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { config } from '../config.js'
import { DiningTable, MenuItem, Order } from '../models/index.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { publish } from '../middleware/realtime.js'
import { asyncHandler, HttpError, validateId } from '../utils/http.js'
import { calculateBill } from '../utils/billing.js'
import { razorpayRequest, toRazorpayPaise, verifyRazorpaySignature } from '../utils/razorpay.js'

const router = Router()
router.use(authenticate)

async function buildOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) throw new HttpError(400, 'An order must contain between 1 and 50 items')
  const requestedIds = items.map((item) => item.menuItemId)
  if (requestedIds.some((id) => !id)) throw new HttpError(400, 'Every order item must reference a menu item')
  const menuItems = await MenuItem.find({ _id: { $in: requestedIds }, available: true })
  const itemById = new Map(menuItems.map((item) => [String(item.id), item]))
  if (itemById.size !== new Set(requestedIds).size) throw new HttpError(400, 'One or more menu items are missing or unavailable')

  return items.map((item) => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw new HttpError(400, 'Item quantities must be whole numbers between 1 and 100')
    }
    const menuItem = itemById.get(String(item.menuItemId))
    return {
      menuItem: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      quantity: item.quantity,
      specialInstructions: typeof item.specialInstructions === 'string' ? item.specialInstructions.trim().slice(0, 300) : '',
    }
  })
}

router.get('/', asyncHandler(async (req, res) => {
  const filter = {}
  if (typeof req.query.status === 'string') filter.status = req.query.status
  const items = await Order.find(filter).populate('table', 'number').populate('createdBy', 'name').sort({ createdAt: -1 }).limit(200).lean()
  res.json({ orders: items })
}))

router.post('/', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  const { tableId, items, specialInstructions = '' } = req.body
  const guestName = typeof req.body.guestName === 'string' ? req.body.guestName.trim() : 'Walk-in'
  const partySize = req.body.partySize === undefined ? 1 : req.body.partySize
  validateId(tableId, 'table id')
  if (guestName.length > 100) throw new HttpError(400, 'Guest name must be 100 characters or fewer')
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 30) throw new HttpError(400, 'Party size must be between 1 and 30')
  const orderItems = await buildOrderItems(items)

  const table = await DiningTable.findById(tableId)
  if (!table || !['available', 'reserved'].includes(table.status) || table.currentOrder) {
    throw new HttpError(409, 'That table is not available for a new order')
  }
  if (table.capacity < partySize) throw new HttpError(409, `Table ${table.number} seats ${table.capacity}; choose a table with enough seats`)
  const order = await Order.create({ table: table.id, guestName: guestName || 'Walk-in', partySize, items: orderItems, specialInstructions, status: 'pending', createdBy: req.user.id })
  const claimed = await DiningTable.findOneAndUpdate(
    { _id: table.id, status: { $in: ['available', 'reserved'] }, currentOrder: null },
    { $set: { status: 'occupied', currentOrder: order.id } },
    { new: true },
  )
  if (!claimed) {
    await Order.findByIdAndDelete(order.id)
    throw new HttpError(409, 'That table was just taken. Choose another table')
  }
  await MenuItem.bulkWrite(orderItems.map((item) => ({ updateOne: { filter: { _id: item.menuItem }, update: { $inc: { soldToday: item.quantity } } } })))
  const populatedOrder = await Order.findById(order.id).populate('table', 'number')
  publish(req, 'order:created', { order: populatedOrder })
  publish(req, 'kitchen:updated', { order: populatedOrder })
  publish(req, 'table:updated', { table: claimed })
  res.status(201).json({ order: populatedOrder })
}))

router.post('/:id/items', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const order = await Order.findById(req.params.id)
  if (!order) throw new HttpError(404, 'Order not found')
  if (order.bill) throw new HttpError(409, 'An order cannot be changed after its bill has been generated')
  if (!['pending', 'preparing'].includes(order.status)) throw new HttpError(409, 'Items can only be added before the kitchen marks the order ready')

  const orderItems = await buildOrderItems(req.body.items)
  order.items.push(...orderItems)
  if (typeof req.body.specialInstructions === 'string' && req.body.specialInstructions.trim()) {
    order.specialInstructions = [order.specialInstructions, req.body.specialInstructions.trim()].filter(Boolean).join('\n').slice(0, 500)
  }
  await order.save()
  await MenuItem.bulkWrite(orderItems.map((item) => ({ updateOne: { filter: { _id: item.menuItem }, update: { $inc: { soldToday: item.quantity } } } })))
  const populatedOrder = await Order.findById(order.id).populate('table', 'number').populate('createdBy', 'name')
  publish(req, 'order:updated', { order: populatedOrder })
  publish(req, 'kitchen:updated', { order: populatedOrder })
  res.json({ order: populatedOrder })
}))

router.patch('/:id/status', allowRoles('admin', 'waiter', 'kitchen'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const transitions = { pending: ['preparing'], preparing: ['ready'], ready: ['served'], served: [] }
  const order = await Order.findById(req.params.id)
  if (!order) throw new HttpError(404, 'Order not found')
  const nextStatus = req.body.status
  if (!transitions[order.status].includes(nextStatus)) throw new HttpError(409, `Cannot move an order from ${order.status} to ${nextStatus}`)
  if (req.user.role === 'kitchen' && !['preparing', 'ready'].includes(nextStatus)) {
    throw new HttpError(403, 'Kitchen staff can only start or finish food preparation')
  }
  order.status = nextStatus
  await order.save()
  const populatedOrder = await Order.findById(order.id).populate('table', 'number')
  publish(req, 'order:updated', { order: populatedOrder })
  publish(req, 'kitchen:updated', { order: populatedOrder })
  res.json({ order: populatedOrder })
}))

router.post('/:id/bill', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const order = await Order.findById(req.params.id)
  if (!order) throw new HttpError(404, 'Order not found')
  if (order.bill?.paymentStatus === 'paid') throw new HttpError(409, 'This order has already been paid')
  if (order.bill) return res.json({ bill: order.bill })
  const rates = {
    serviceChargeRate: req.body.serviceChargeRate === undefined ? 0.05 : req.body.serviceChargeRate,
    taxRate: req.body.taxRate === undefined ? 0.08 : req.body.taxRate,
    discount: req.body.discount === undefined ? 0 : req.body.discount,
  }
  if (
    !Number.isFinite(rates.serviceChargeRate) || rates.serviceChargeRate < 0 || rates.serviceChargeRate > 1
    || !Number.isFinite(rates.taxRate) || rates.taxRate < 0 || rates.taxRate > 1
    || !Number.isFinite(rates.discount) || rates.discount < 0
  ) {
    throw new HttpError(400, 'Tax and service rates must be between 0 and 1; discount must be non-negative')
  }
  const bill = calculateBill(order.items, rates)
  order.bill = { ...bill, paymentStatus: 'unpaid' }
  await order.save()
  publish(req, 'bill:updated', { orderId: order.id, bill: order.bill })
  res.json({ bill: order.bill })
}))

router.post('/:id/payment/razorpay-order', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const order = await Order.findById(req.params.id)
  if (!order) throw new HttpError(404, 'Order not found')
  if (!order.bill) throw new HttpError(409, 'Generate a bill before starting online payment')
  if (order.bill.paymentStatus === 'paid') throw new HttpError(409, 'This order has already been paid')
  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    throw new HttpError(409, 'Online payments are not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env and restart the API.')
  }

  const amount = toRazorpayPaise(order.bill.total)
  if (order.bill.razorpayOrderId) {
    return res.json({
      keyId: config.razorpayKeyId,
      order: { id: order.bill.razorpayOrderId, amount, currency: 'INR' },
    })
  }

  const providerOrder = await razorpayRequest('orders', {
    method: 'POST',
    body: {
      amount,
      currency: 'INR',
      receipt: randomUUID().replaceAll('-', ''),
      notes: { dineflowOrderId: order.id },
    },
  })
  if (
    typeof providerOrder.id !== 'string'
    || providerOrder.amount !== amount
    || providerOrder.currency !== 'INR'
    || providerOrder.status !== 'created'
  ) {
    throw new HttpError(424, 'Razorpay returned an unexpected order.')
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order.id, 'bill.paymentStatus': 'unpaid', 'bill.razorpayOrderId': null },
    { $set: { 'bill.razorpayOrderId': providerOrder.id } },
    { new: true },
  )
  if (!updatedOrder) {
    const latestOrder = await Order.findById(order.id)
    if (latestOrder?.bill?.razorpayOrderId) {
      return res.json({
        keyId: config.razorpayKeyId,
        order: { id: latestOrder.bill.razorpayOrderId, amount, currency: 'INR' },
      })
    }
    throw new HttpError(409, 'This bill changed while starting online payment. Reload and try again.')
  }
  publish(req, 'bill:updated', { orderId: updatedOrder.id, bill: updatedOrder.bill })
  res.json({ keyId: config.razorpayKeyId, order: { id: providerOrder.id, amount, currency: 'INR' } })
}))

router.post('/:id/payment/verify', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const { razorpay_order_id: providerOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body
  if (
    typeof providerOrderId !== 'string' || providerOrderId.length > 100
    || typeof paymentId !== 'string' || paymentId.length > 100
    || typeof signature !== 'string' || signature.length > 128
  ) {
    throw new HttpError(400, 'Razorpay payment details are required')
  }

  const order = await Order.findById(req.params.id)
  if (!order) throw new HttpError(404, 'Order not found')
  if (!order.bill?.razorpayOrderId || providerOrderId !== order.bill.razorpayOrderId) {
    throw new HttpError(409, 'The Razorpay order does not match this bill')
  }
  if (!verifyRazorpaySignature(order.bill.razorpayOrderId, paymentId, signature, config.razorpayKeySecret)) {
    throw new HttpError(400, 'Razorpay payment signature is invalid')
  }
  if (order.bill.paymentStatus === 'paid') {
    if (order.bill.razorpayPaymentId !== paymentId) throw new HttpError(409, 'This order has already been paid')
    const table = await DiningTable.findById(order.table)
    return res.json({ order, table })
  }

  const amount = toRazorpayPaise(order.bill.total)
  let payment = await razorpayRequest(`payments/${encodeURIComponent(paymentId)}`)
  if (payment.order_id !== providerOrderId || payment.amount !== amount || payment.currency !== 'INR') {
    throw new HttpError(409, 'The Razorpay payment does not match this bill')
  }
  if (payment.status === 'authorized') {
    payment = await razorpayRequest(`payments/${encodeURIComponent(paymentId)}/capture`, {
      method: 'POST',
      body: { amount, currency: 'INR' },
    })
  }
  if (payment.status !== 'captured') {
    throw new HttpError(409, 'Razorpay has not captured this payment')
  }

  const paidOrder = await Order.findOneAndUpdate(
    { _id: order.id, 'bill.paymentStatus': 'unpaid', 'bill.razorpayOrderId': providerOrderId },
    { $set: {
      'bill.paymentMethod': 'razorpay',
      'bill.paymentStatus': 'paid',
      'bill.paidAt': new Date(),
      'bill.razorpayPaymentId': paymentId,
    } },
    { new: true },
  )
  if (!paidOrder) {
    const latestOrder = await Order.findById(order.id)
    if (latestOrder?.bill?.paymentStatus === 'paid' && latestOrder.bill.razorpayPaymentId === paymentId) {
      const table = await DiningTable.findById(order.table)
      return res.json({ order: latestOrder, table })
    }
    throw new HttpError(409, 'This order has already been paid')
  }

  const table = await DiningTable.findByIdAndUpdate(order.table, { status: 'cleaning', currentOrder: null }, { new: true })
  publish(req, 'bill:updated', { orderId: paidOrder.id, bill: paidOrder.bill })
  publish(req, 'table:updated', { table })
  res.json({ order: paidOrder, table })
}))

router.post('/:id/payment', allowRoles('admin', 'waiter'), asyncHandler(async (req, res) => {
  validateId(req.params.id)
  const { paymentMethod } = req.body
  if (!['cash', 'card', 'upi'].includes(paymentMethod)) throw new HttpError(400, 'Choose cash, card, or UPI')
  const order = await Order.findById(req.params.id)
  if (!order) throw new HttpError(404, 'Order not found')
  if (!order.bill) throw new HttpError(409, 'Generate a bill before recording payment')
  if (order.bill.paymentStatus === 'paid') throw new HttpError(409, 'This order has already been paid')
  if (order.bill.razorpayOrderId) throw new HttpError(409, 'Complete the active Razorpay checkout before recording another payment')
  order.bill.paymentMethod = paymentMethod
  order.bill.paymentStatus = 'paid'
  order.bill.paidAt = new Date()
  await order.save()
  const table = await DiningTable.findByIdAndUpdate(order.table, { status: 'cleaning', currentOrder: null }, { new: true })
  publish(req, 'bill:updated', { orderId: order.id, bill: order.bill })
  publish(req, 'table:updated', { table })
  res.json({ order, table })
}))

export default router
