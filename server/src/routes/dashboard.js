import { Router } from 'express'
import { DiningTable, InventoryItem, MenuItem, Order, Reservation } from '../models/index.js'
import { authenticate, allowRoles } from '../middleware/auth.js'
import { asyncHandler } from '../utils/http.js'

const router = Router()
router.use(authenticate)

router.get('/', asyncHandler(async (_req, res) => {
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfWeek = new Date(startOfDay)
  startOfWeek.setDate(startOfWeek.getDate() - 6)
  const [tables, ordersToday, reservationsToday, recentOrders, upcomingReservations, paidOrders, popularItems, lowStock] = await Promise.all([
    DiningTable.find().select('status').lean(),
    Order.find({ createdAt: { $gte: startOfDay } }).select('bill status createdAt').lean(),
    Reservation.countDocuments({ startsAt: { $gte: startOfDay, $lt: new Date(startOfDay.getTime() + 86400000) }, status: { $nin: ['cancelled', 'completed'] } }),
    Order.find().populate('table', 'number').sort({ createdAt: -1 }).limit(8).lean(),
    Reservation.find({ startsAt: { $gte: now }, status: { $in: ['confirmed', 'seated'] } }).populate('table', 'number').sort({ startsAt: 1 }).limit(5).lean(),
    Order.find({ 'bill.paymentStatus': 'paid', 'bill.paidAt': { $gte: startOfWeek } }).select('bill createdAt').lean(),
    MenuItem.find().sort({ soldToday: -1 }).limit(5).select('name category price available soldToday').lean(),
    InventoryItem.find({ $expr: { $lte: ['$quantity', '$reorderLevel'] } }).sort({ quantity: 1 }).limit(5).lean(),
  ])
  const paidToday = ordersToday.filter((order) => order.bill?.paymentStatus === 'paid')
  const revenueToday = paidToday.reduce((sum, order) => sum + order.bill.total, 0)
  const dailyRevenue = new Map()
  for (const order of paidOrders) {
    const date = new Date(order.bill.paidAt)
    date.setHours(0, 0, 0, 0)
    const key = date.toISOString().slice(0, 10)
    dailyRevenue.set(key, (dailyRevenue.get(key) || 0) + order.bill.total)
  }
  const revenueTrend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startOfWeek)
    date.setDate(startOfWeek.getDate() + index)
    const key = date.toISOString().slice(0, 10)
    return { day: date.toLocaleDateString('en-US', { weekday: 'short' }), revenue: Math.round((dailyRevenue.get(key) || 0) * 100) / 100 }
  })

  res.json({
    metrics: {
      revenueToday: Math.round(revenueToday * 100) / 100,
      ordersToday: ordersToday.length,
      reservationsToday,
      tablesTotal: tables.length,
      tablesOccupied: tables.filter((table) => table.status === 'occupied').length,
      tablesAvailable: tables.filter((table) => table.status === 'available').length,
      averageOrderValue: paidToday.length ? Math.round((revenueToday / paidToday.length) * 100) / 100 : 0,
    },
    revenueTrend,
    recentOrders,
    upcomingReservations,
    popularItems,
    lowStock,
  })
}))

router.get('/reports', allowRoles('admin'), asyncHandler(async (req, res) => {
  const now = new Date()
  const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90)
  const start = new Date(now)
  start.setDate(start.getDate() - days + 1)
  start.setHours(0, 0, 0, 0)
  const [orders, itemCount, tableCount] = await Promise.all([
    Order.find({ 'bill.paymentStatus': 'paid', 'bill.paidAt': { $gte: start } }).select('items bill createdAt').lean(),
    MenuItem.countDocuments(),
    DiningTable.countDocuments(),
  ])
  const revenue = orders.reduce((sum, order) => sum + order.bill.total, 0)
  const soldByItem = new Map()
  for (const order of orders) {
    for (const item of order.items) soldByItem.set(item.name, (soldByItem.get(item.name) || 0) + item.quantity)
  }
  const bestSellers = [...soldByItem].map(([name, quantity]) => ({ name, quantity }))
    .sort((left, right) => right.quantity - left.quantity).slice(0, 10)
  res.json({
    periodDays: days,
    revenue: Math.round(revenue * 100) / 100,
    paidOrders: orders.length,
    averageOrderValue: orders.length ? Math.round((revenue / orders.length) * 100) / 100 : 0,
    menuItems: itemCount,
    tables: tableCount,
    bestSellers,
  })
}))

export default router
