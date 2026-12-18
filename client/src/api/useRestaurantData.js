import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { apiRequest, getToken } from './client'
import { formatCurrency } from '../utils/currency'

const SOCKET_ORIGIN = import.meta.env.VITE_API_URL
  ? new URL(import.meta.env.VITE_API_URL, window.location.origin).origin
  : window.location.origin
const colors = ['lavender', 'peach', 'blue', 'pink', 'mint']

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'DF'
}

function displayTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function toOrder(order, index) {
  const guest = order.guestName || order.createdBy?.name || 'Walk-in'
  const items = order.items.map((item) => `${item.name}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`).join(', ')
  const total = order.bill?.total ?? order.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  return {
    id: `#DF-${order._id.slice(-4).toUpperCase()}`,
    recordId: order._id,
    guest,
    waiter: order.createdBy?.name || 'Unassigned',
    partySize: order.partySize || 1,
    initials: initials(guest),
    color: colors[index % colors.length],
    items,
    table: order.table?.number || '—',
    time: displayTime(order.createdAt),
    total: formatCurrency(total),
    status: order.status[0].toUpperCase() + order.status.slice(1),
    paymentStatus: order.bill?.paymentStatus || 'unpaid',
    raw: order,
  }
}

function toReservation(reservation) {
  const date = new Date(reservation.startsAt)
  const status = reservation.status[0].toUpperCase() + reservation.status.slice(1)
  return {
    name: reservation.name,
    initials: initials(reservation.name),
    party: reservation.partySize,
    time: displayTime(date),
    table: reservation.table?.number || 'Unassigned',
    status: status === 'Confirmed' ? 'Confirmed' : status === 'Seated' ? 'Seated' : 'Awaiting',
    recordId: reservation._id,
    raw: reservation,
  }
}

function toTable(table, orders) {
  const number = table.number.replace(/^T-/i, '')
  const activeOrder = orders.find((order) => order.raw.table?._id === table._id)
  return {
    number,
    recordId: table._id,
    activeOrderId: activeOrder?.recordId || '',
    activeOrderStatus: activeOrder?.status || '',
    seats: table.capacity,
    status: table.status[0].toUpperCase() + table.status.slice(1),
    guest: activeOrder?.guest || '',
    time: activeOrder ? `${Math.max(1, Math.round((Date.now() - new Date(activeOrder.raw.createdAt)) / 60000))} min` : '',
  }
}

export default function useRestaurantData(user, onError) {
  const [dashboard, setDashboard] = useState(null)
  const [orders, setOrders] = useState([])
  const [tables, setTables] = useState([])
  const [menu, setMenu] = useState([])
  const [reservations, setReservations] = useState([])
  const [inventory, setInventory] = useState([])
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  const refresh = useCallback(async () => {
    const token = getToken()
    if (!user || !token) return
    try {
      const [dashboardResult, orderResult, tableResult, menuResult, reservationResult] = await Promise.all([
        apiRequest('/dashboard', { token }),
        apiRequest('/orders', { token }),
        apiRequest('/tables', { token }),
        apiRequest('/menu', { token }),
        apiRequest('/reservations', { token }),
      ])
      const formattedOrders = orderResult.orders.map(toOrder)
      setDashboard(dashboardResult)
      setOrders(formattedOrders)
      setTables(tableResult.tables.map((table) => toTable(table, formattedOrders)))
      setMenu(menuResult.items.map((item) => ({
        ...item,
        recordId: item._id,
        sold: item.soldToday,
        price: formatCurrency(item.price),
      })))
      setReservations(reservationResult.reservations.map(toReservation))
      if (user.role === 'admin') {
        const inventoryResult = await apiRequest('/inventory', { token })
        setInventory(inventoryResult.items)
      } else {
        setInventory([])
      }
      onErrorRef.current('')
    } catch (error) {
      onErrorRef.current(error.message)
    }
  }, [user])

  useEffect(() => {
    if (!user) return undefined
    const initialRefresh = window.setTimeout(() => void refresh(), 0)
    const token = getToken()
    const socket = io(SOCKET_ORIGIN, { auth: { token }, transports: ['websocket', 'polling'] })
    const reloadEvents = ['order:created', 'order:updated', 'kitchen:updated', 'table:updated', 'menu:updated', 'reservation:updated', 'bill:updated', 'inventory:updated']
    let updateTimeout
    socket.on('connect', () => {
      void refresh()
    })
    for (const event of reloadEvents) {
      socket.on(event, () => {
        window.clearTimeout(updateTimeout)
        updateTimeout = window.setTimeout(() => void refresh(), 75)
      })
    }
    socket.on('connect_error', (error) => {
      onErrorRef.current(`Live updates unavailable: ${error.message}`)
    })
    return () => {
      window.clearTimeout(initialRefresh)
      window.clearTimeout(updateTimeout)
      socket.disconnect()
    }
  }, [refresh, user])

  const kitchenTickets = orders.filter((order) => order.status !== 'Served').map((order) => ({
    id: `KOT-${order.recordId.slice(-4).toUpperCase()}`,
    recordId: order.recordId,
    table: order.table,
    guest: order.guest,
    partySize: order.partySize,
    time: order.time,
    status: order.status,
    items: order.raw.items.map((item) => `${item.name} × ${item.quantity}`),
    note: order.raw.specialInstructions || order.raw.items.find((item) => item.specialInstructions)?.specialInstructions || '',
  }))

  return { dashboard, orders, tables, menu, reservations, inventory, kitchenTickets, refresh }
}
