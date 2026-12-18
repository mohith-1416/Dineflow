import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  Download,
  Filter,
  Menu as MenuIcon,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  UsersRound,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react'
import { apiRequest, getToken, signIn, signOut } from './api/client'
import { openRazorpayCheckout } from './api/razorpay'
import useRestaurantData from './api/useRestaurantData'
import ActionDialog from './components/ActionDialog'
import LoginPage from './components/LoginPage'
import RevenueChart from './components/RevenueChart'
import Sidebar from './components/Sidebar'
import { formatCurrency } from './utils/currency'
import './App.css'

const pageDescriptions = {
  Overview: 'Here’s what’s happening at your restaurant today.',
  Orders: 'Keep every order moving, from the table to the pass.',
  Tables: 'A live look at your floor, all in one place.',
  Menu: 'Manage your dishes, availability, and pricing.',
  Reservations: 'Your guests, thoughtfully expected.',
  Kitchen: 'The kitchen is in sync. Keep the good food coming.',
  Inventory: 'Stay ahead of what your kitchen needs.',
  Reports: 'The numbers behind a great service.',
  Team: 'Meet the people who make it happen.',
  Settings: 'Make Dineflow work the way your restaurant does.',
  'Help center': 'Find answers and get the support you need.',
}

const settingsKey = 'dineflow-settings'
const defaultWorkspaceSettings = {
  restaurantName: 'Reddy',
  location: 'Andhra Pradesh, India',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  notifications: true,
  autoResetTables: true,
}

function loadWorkspaceSettings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(settingsKey) || '{}')
    const saved = parsed && typeof parsed === 'object' ? parsed : {}
    const legacyRestaurant = saved.restaurantName === 'Laurel & Rye'
    return {
      ...defaultWorkspaceSettings,
      ...saved,
      ...(legacyRestaurant ? {
        restaurantName: defaultWorkspaceSettings.restaurantName,
        location: defaultWorkspaceSettings.location,
        timezone: defaultWorkspaceSettings.timezone,
      } : {}),
      ...(!saved.location ? {
        location: defaultWorkspaceSettings.location,
        timezone: defaultWorkspaceSettings.timezone,
      } : {}),
      currency: 'INR',
    }
  } catch {
    return { ...defaultWorkspaceSettings }
  }
}

const money = formatCurrency
const displayDate = (date = new Date()) => date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

function Avatar({ initials, color = 'lavender' }) {
  return <span className={`avatar avatar-${color}`}>{initials}</span>
}

function StatusBadge({ children }) {
  const className = children.toLowerCase().replaceAll(' ', '-')
  return <span className={`status-badge status-${className}`}>{children}</span>
}

function SectionHeading({ title, action, onAction }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {action && <button className="text-action" onClick={onAction}>{action}<ArrowRight size={15} /></button>}
    </div>
  )
}

function Overview({ query, dashboard, orders, reservations, user, onNavigate, onOpenDialog }) {
  const metrics = dashboard?.metrics || {}
  const filteredOrders = orders.filter((order) =>
    `${order.id} ${order.guest} ${order.items} ${order.table}`.toLowerCase().includes(query.toLowerCase()),
  )
  const occupancy = metrics.tablesTotal ? Math.round((metrics.tablesOccupied / metrics.tablesTotal) * 100) : 0
  const trend = (dashboard?.revenueTrend || []).map((item) => ({ day: item.day, current: item.revenue, previous: 0 }))

  return (
    <>
      <div className="welcome-strip">
        <div className="welcome-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> {displayDate().toUpperCase()}</div>
          <h1>Good afternoon, {user.name.split(/\s+/)[0]} <span>✦</span></h1>
          <p>Here’s the latest from your floor. Looking good today.</p>
        </div>
        <div className="welcome-actions">
          <button className="button button-secondary" onClick={() => onNavigate(user.role === 'admin' ? 'Reports' : 'Reservations')}><Download size={16} /> {user.role === 'admin' ? 'View reports' : 'Reservations'}</button>
          {user.role !== 'kitchen' && <button className="button button-primary" onClick={() => onOpenDialog('order')}><Plus size={17} /> New order</button>}
        </div>
      </div>

      <div className="stats-grid">
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon stat-icon-green"><Wallet size={19} /></span><span className="stat-period">Today</span></div>
          <p className="stat-label">Total revenue</p><div className="stat-value">{money(metrics.revenueToday)}</div>
          <div className="stat-foot"><span>Paid orders only</span></div><div className="stat-spark spark-green"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon stat-icon-blue"><UtensilsCrossed size={18} /></span><span className="stat-period">Today</span></div>
          <p className="stat-label">Total orders</p><div className="stat-value">{metrics.ordersToday || 0}</div>
          <div className="stat-foot"><span>Orders placed today</span></div><div className="stat-spark spark-blue"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon stat-icon-orange"><CalendarDays size={18} /></span><span className="stat-period">Today</span></div>
          <p className="stat-label">Reservations</p><div className="stat-value">{metrics.reservationsToday || 0}</div>
          <div className="stat-foot"><span>Upcoming bookings today</span></div><div className="stat-spark spark-orange"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-icon stat-icon-purple"><UsersRound size={18} /></span><span className="stat-period">Right now</span></div>
          <p className="stat-label">Tables occupied</p><div className="stat-value">{metrics.tablesOccupied || 0}<span className="stat-denominator">/{metrics.tablesTotal || 0}</span></div>
          <div className="stat-foot"><span className="occupancy-label"><span /> {occupancy}% occupancy</span><span>{metrics.tablesAvailable || 0} tables open</span></div>
          <div className="occupancy-bar"><span style={{ width: `${occupancy}%` }} /></div>
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel revenue-panel">
          <div className="panel-heading">
            <div><p className="panel-kicker">REVENUE OVERVIEW</p><div className="revenue-total">{money(trend.reduce((sum, item) => sum + item.current, 0))}</div><p className="panel-subtitle">Revenue from payments recorded this week.</p></div>
            <span className="select-button">Last 7 days</span>
          </div>
          <div className="chart-legend"><span><i className="legend-current" /> Revenue</span></div>
          <RevenueChart data={trend} />
        </section>

        <section className="panel service-panel">
          <SectionHeading title="Today at a glance" />
          <div className="service-summary"><div className="service-ring"><div><strong>{metrics.tablesTotal ? occupancy : 0}%</strong><span>occupied</span></div></div><div className="service-summary-copy"><div className="rating-stars">● ● ●</div><strong>{metrics.tablesAvailable || 0} tables ready</strong><span>{metrics.tablesOccupied || 0} currently serving guests</span></div></div>
          <div className="service-divider" />
          <div className="service-line"><span>Avg. paid order</span><strong>{money(metrics.averageOrderValue)}</strong></div>
          <div className="service-line"><span>Menu items</span><strong>{dashboard?.popularItems?.length || 0} popular dishes</strong></div>
          <div className="service-line"><span>Low-stock alerts</span><strong>{dashboard?.lowStock?.length || 0} items</strong></div>
          <button className="service-link" onClick={() => onNavigate('Reports')}>View all insights <ArrowRight size={15} /></button>
        </section>

        <section className="panel orders-panel">
          <SectionHeading title="Recent orders" action="View all orders" onAction={() => onNavigate('Orders')} />
          <div className="orders-table-wrap"><table className="orders-table">
            <thead><tr><th>ORDER</th><th>GUEST</th><th>TABLE</th><th>TIME</th><th>TOTAL</th><th>STATUS</th><th /></tr></thead>
            <tbody>{filteredOrders.slice(0, 5).map((order) => (
              <tr key={order.recordId}>
                <td className="order-id">{order.id}</td><td><div className="guest-cell"><Avatar initials={order.initials} color={order.color} /><div><strong>{order.guest}</strong><span>{order.items}</span></div></div></td>
                <td>{order.table}</td><td>{order.time}</td><td className="order-total">{order.total}</td><td><StatusBadge>{order.status}</StatusBadge></td>
                <td><button className="more-button" aria-label={`More options for ${order.id}`}><MoreHorizontal size={17} /></button></td>
              </tr>
            ))}{filteredOrders.length === 0 && <tr><td className="empty-row" colSpan="7">No orders match “{query}”.</td></tr>}</tbody>
          </table></div>
        </section>

        <section className="panel reservations-panel">
          <div className="reservation-heading"><div><p className="panel-kicker">COMING UP</p><h2>Reservations</h2></div><button className="icon-button" aria-label="More reservation options"><MoreHorizontal size={19} /></button></div>
          <div className="reservation-date"><CalendarDays size={15} /> {displayDate()} <span>·</span> {reservations.length} upcoming</div>
          <div className="reservation-list">{reservations.slice(0, 3).map((reservation) => (
            <div className="reservation-row" key={reservation.recordId}><div className="reservation-time">{reservation.time}</div><Avatar initials={reservation.initials} color="blue" /><div className="reservation-guest"><strong>{reservation.name}</strong><span>{reservation.party} guests · {reservation.table}</span></div><span className={`reservation-status ${reservation.status.toLowerCase()}`}><i />{reservation.status}</span></div>
          ))}</div>
          <button className="service-link reservation-link" onClick={() => onNavigate('Reservations')}>See all reservations <ArrowRight size={15} /></button>
        </section>
      </div>
    </>
  )
}

function OrdersPage({ query, orders, role, onAdvance, onPay, onOpenDialog }) {
  const filteredOrders = orders.filter((order) =>
    `${order.id} ${order.guest} ${order.items} ${order.table} ${order.status}`.toLowerCase().includes(query.toLowerCase()),
  )
  const nextStatus = { Pending: 'preparing', Preparing: 'ready', Ready: 'served' }
  return (
    <section className="panel page-panel">
      <div className="list-toolbar"><div className="list-summary"><strong>{orders.length} orders</strong><span>{displayDate()} · Live order status</span></div><div className="toolbar-actions"><button className="button button-secondary button-small"><Filter size={15} /> Filter</button>{role !== 'kitchen' && <button className="button button-primary button-small" onClick={onOpenDialog}><Plus size={16} /> New order</button>}</div></div>
      <div className="orders-table-wrap"><table className="orders-table full-orders">
        <thead><tr><th>ORDER</th><th>GUEST</th><th>ITEMS</th><th>TABLE</th><th>TIME</th><th>TOTAL</th><th>STATUS</th><th>ACTION</th></tr></thead>
        <tbody>{filteredOrders.map((order) => <tr key={order.recordId}>
          <td className="order-id">{order.id}</td><td><div className="guest-cell"><Avatar initials={order.initials} color={order.color} /><div><strong>{order.guest}</strong><span>{order.partySize} covers · {order.waiter}</span></div></div></td><td>{order.items}</td><td>{order.table}</td><td>{order.time}</td><td className="order-total">{order.total}</td><td><StatusBadge>{order.status}</StatusBadge></td>
          <td>{role !== 'kitchen' && order.status === 'Served' && order.paymentStatus !== 'paid' ? <button className="inline-action" onClick={() => onPay(order)}>Pay bill</button> : nextStatus[order.status] && !(role === 'kitchen' && order.status === 'Ready') ? <button className="inline-action" onClick={() => onAdvance(order, nextStatus[order.status])}>Next status</button> : <span className="paid-label">{order.paymentStatus === 'paid' ? 'Paid' : '—'}</span>}</td>
        </tr>)}</tbody>
      </table>{filteredOrders.length === 0 && <p className="empty-state">No orders found. Start a new order to get service moving.</p>}</div>
    </section>
  )
}

function TablesPage({ tables, role, onStatusChange, onOpenDialog, onOpenOrder }) {
  const [filter, setFilter] = useState('All tables')
  const visibleTables = filter === 'All tables' ? tables : tables.filter((table) => table.status === filter)
  const count = (status) => tables.filter((table) => table.status === status).length
  return (
    <>
      <div className="table-overview"><div className="mini-stat"><span className="table-legend available"><i /> Available</span><strong>{count('Available')}</strong></div><div className="mini-stat"><span className="table-legend occupied"><i /> Occupied</span><strong>{count('Occupied')}</strong></div><div className="mini-stat"><span className="table-legend reserved"><i /> Reserved</span><strong>{count('Reserved')}</strong></div><div className="mini-stat"><span className="table-legend cleaning"><i /> Needs reset</span><strong>{count('Cleaning')}</strong></div></div>
      <section className="panel page-panel">
        <div className="list-toolbar"><div className="list-summary"><strong>Floor plan</strong><span>{tables.length} tables · {tables.reduce((sum, table) => sum + table.seats, 0)} seats</span></div><div className="toolbar-actions"><select className="select-button" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All tables</option><option>Available</option><option>Occupied</option><option>Reserved</option><option>Cleaning</option></select>{role === 'admin' && <button className="button button-primary button-small" onClick={onOpenDialog}><Plus size={16} /> Add table</button>}</div></div>
        <div className="tables-grid">{visibleTables.map((table) => <article className={`table-card table-${table.status.toLowerCase()}`} key={table.recordId}>
          <div className="table-card-top"><span className="table-number">T-{table.number}</span><StatusBadge>{table.status}</StatusBadge></div><div className="table-card-visual"><img src="/table-setting.svg" alt="" /><div className="table-round"><span>{table.number}</span></div></div>
          <div className="table-card-foot"><span>{table.seats} seats</span>{table.guest ? <strong>{table.guest}</strong> : <span>Ready for guests</span>}</div>
          {table.time && <div className="table-time"><Clock3 size={13} /> {table.time}</div>}
          {role !== 'kitchen' && ['Available', 'Reserved'].includes(table.status) && <button className="table-order-button" onClick={() => onOpenOrder(table.recordId)}><Plus size={13} /> Take order</button>}
          {role !== 'kitchen' && table.status === 'Occupied' && table.activeOrderId && ['Pending', 'Preparing'].includes(table.activeOrderStatus) && <button className="table-order-button" onClick={() => onOpenOrder(table.recordId, table.activeOrderId)}><Plus size={13} /> Add items</button>}
          {['Available', 'Cleaning'].includes(table.status) && <button className="table-reset-button" onClick={() => onStatusChange(table, table.status === 'Available' ? 'cleaning' : 'available')}>{table.status === 'Available' ? 'Mark for reset' : 'Mark ready'}</button>}
        </article>)}</div>
        {visibleTables.length === 0 && <p className="empty-state">No tables in this category.</p>}
      </section>
    </>
  )
}

const menuImages = {
  'Paneer Tikka': { src: '/menu-images/paneer-tikka.jpg', position: 'center 52%' },
  'Chicken Tikka': { src: '/menu-images/chicken-tikka.jpg', position: 'center 45%' },
  'Tandoori Prawns': { src: '/menu-images/tandoori-prawns.jpg', position: 'center 50%' },
  'Butter Chicken': { src: '/menu-images/butter-chicken.jpg', position: 'center 50%' },
  'Hyderabadi Chicken Biryani': { src: '/menu-images/chicken-biryani.jpg', position: 'center 52%' },
  'Dal Makhani': { src: '/menu-images/dal-makhani.jpg', position: '68% 50%' },
  'Masala Dosa': { src: '/menu-images/masala-dosa.jpg', position: 'center 50%' },
  'Gulab Jamun': { src: '/menu-images/gulab-jamun.jpg', position: 'center 50%' },
  'Mango Lassi': { src: '/menu-images/mango-lassi.jpg', position: 'center 48%' },
}

function MenuPage({ query, menu, role, onOpenDialog, onToggle, onOpenOrder }) {
  const [category, setCategory] = useState('All dishes')
  const categories = ['All dishes', ...new Set(menu.map((item) => item.category))]
  const filteredItems = menu.filter((item) => `${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase()))
  const visibleItems = category === 'All dishes' ? filteredItems : filteredItems.filter((item) => item.category === category)
  return <section className="panel page-panel menu-page">
    <div className="list-toolbar"><div className="list-summary"><strong>Today’s menu</strong><span>{menu.filter((item) => item.available).length} available · {menu.length} dishes</span></div>{role === 'admin' && <div className="toolbar-actions"><button className="button button-primary button-small" onClick={onOpenDialog}><Plus size={16} /> Add dish</button></div>}</div>
    <div className="menu-categories" aria-label="Filter menu category">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <div className="menu-card-grid">{visibleItems.map((item, index) => {
      const image = menuImages[item.name]
      return <article className={`menu-card menu-art-${index % 4}`} key={item.recordId}>
      <div className={`menu-artwork ${image ? 'has-food-image' : ''}`}>{image && <img className="menu-food-image" src={image.src} alt={item.name} loading="lazy" decoding="async" style={{ objectPosition: image.position }} />}<span className="menu-plate"><UtensilsCrossed size={23} /></span><span className="menu-category-tag">{item.category}</span>{role === 'admin' && <button className="menu-availability" onClick={() => onToggle(item)} aria-label={`Toggle ${item.name} availability`}><MoreHorizontal size={17} /></button>}</div>
      <div className="menu-card-body"><div className="menu-card-title"><h3>{item.name}</h3><strong>{item.price}</strong></div><p>{item.description || 'Freshly prepared by our kitchen.'}</p>
        <div className="menu-card-meta"><StatusBadge>{item.available ? 'Available' : 'Sold out'}</StatusBadge><span>{item.sold} sold today</span></div>
        {role !== 'kitchen' && <button className="menu-add-button" disabled={!item.available} onClick={() => onOpenOrder(item.recordId)}><Plus size={14} /> Add to order</button>}
      </div>
    </article>
    })}</div>
    {visibleItems.length === 0 && <p className="empty-state">No dishes match this category or search.</p>}
  </section>
}

function ReservationsPage({ reservations, role, onOpenDialog, onSeat, onCancel }) {
  return <section className="panel page-panel">
    <div className="list-toolbar"><div className="list-summary"><strong>Reservations</strong><span>{reservations.length} active bookings</span></div><div className="toolbar-actions"><button className="button button-primary button-small" onClick={onOpenDialog}><Plus size={16} /> Add reservation</button></div></div>
    <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>GUEST</th><th>PARTY SIZE</th><th>TIME</th><th>TABLE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{reservations.map((item) => <tr key={item.recordId}>
      <td><div className="guest-cell"><Avatar initials={item.initials} color="blue" /><div><strong>{item.name}</strong><span>Reservation</span></div></div></td><td>{item.party} guests</td><td>{item.time}</td><td>{item.table}</td><td><StatusBadge>{item.status}</StatusBadge></td><td>{role !== 'kitchen' && item.status === 'Confirmed' ? <div className="reservation-actions"><button className="inline-action" onClick={() => onSeat(item)}>Seat</button><button className="inline-action cancel-action" onClick={() => onCancel(item)}>Cancel</button></div> : '—'}</td>
    </tr>)}</tbody></table>{reservations.length === 0 && <p className="empty-state">There are no upcoming reservations.</p>}</div>
  </section>
}

function KitchenPage({ tickets, role, onAdvance }) {
  const nextStatus = { Pending: 'preparing', Preparing: 'ready', Ready: 'served' }
  return <div className="kitchen-grid">{tickets.map((ticket) => <article className="panel kitchen-ticket" key={ticket.recordId}>
    <div className="ticket-top"><span className="ticket-id">{ticket.id}</span><StatusBadge>{ticket.status}</StatusBadge></div><div className="ticket-table">{ticket.table}<span>Table</span></div><div className="ticket-time"><Clock3 size={14} /> Received {ticket.time}</div><div className="ticket-guest">{ticket.guest} · {ticket.partySize} covers</div>
    <div className="ticket-divider" /><div className="ticket-items">{ticket.items.map((item) => <div key={item}><CircleCheck size={15} /><span>{item}</span></div>)}</div>
    {ticket.note && <div className="ticket-note"><Sparkles size={14} /><span>{ticket.note}</span></div>}
    {ticket.status !== 'Ready' || role !== 'kitchen' ? <button className={`button ${ticket.status === 'Ready' ? 'button-secondary' : 'button-primary'} ticket-action`} onClick={() => onAdvance(ticket, nextStatus[ticket.status])}>{ticket.status === 'Pending' ? 'Start preparing' : ticket.status === 'Preparing' ? 'Mark as ready' : 'Mark as served'}<ArrowRight size={15} /></button> : <p className="ticket-waiting">Waiting for the waiter to serve</p>}
  </article>)}{tickets.length === 0 && <section className="panel simple-page"><div className="simple-icon"><CircleCheck size={22} /></div><h2>Kitchen is all caught up</h2><p>New orders will appear here as soon as the team sends them.</p></section>}</div>
}

function InventoryPage({ inventory, onOpenDialog, onAdjust }) {
  return <section className="panel page-panel">
    <div className="list-toolbar"><div className="list-summary"><strong>Stock on hand</strong><span>{inventory.length} tracked ingredients</span></div><div className="toolbar-actions"><button className="button button-primary button-small" onClick={onOpenDialog}><Plus size={16} /> Add item</button></div></div>
    <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>ITEM</th><th>ON HAND</th><th>COST / UNIT</th><th>REORDER LEVEL</th><th>STATUS</th><th>UPDATE STOCK</th></tr></thead><tbody>{inventory.map((item) => {
      const low = item.quantity <= item.reorderLevel
      return <tr key={item._id}><td className="order-total">{item.name}</td><td>{item.quantity} {item.unit}</td><td>{formatCurrency(item.unitCost)} / {item.unit}</td><td>{item.reorderLevel} {item.unit}</td><td><StatusBadge>{low ? 'Low stock' : 'In stock'}</StatusBadge></td><td><div className="stock-adjust"><button onClick={() => onAdjust(item, Math.max(0, item.quantity - 1))} aria-label={`Reduce ${item.name} stock`}>−</button><button onClick={() => onAdjust(item, item.quantity + 1)} aria-label={`Add ${item.name} stock`}>+</button></div></td></tr>
    })}</tbody></table>{inventory.length === 0 && <p className="empty-state">No inventory items yet.</p>}</div>
  </section>
}

function ReportsPage({ onError }) {
  const [report, setReport] = useState(null)
  useEffect(() => {
    let active = true
    apiRequest('/dashboard/reports?days=7').then((result) => { if (active) setReport(result) }).catch((error) => { if (active) onError(error.message) })
    return () => { active = false }
  }, [onError])
  function downloadReport() {
    if (!report) return
    const rows = [
      ['Metric', 'Value'],
      ['Revenue', report.revenue],
      ['Paid orders', report.paidOrders],
      ['Average order', report.averageOrderValue],
      ['Menu items', report.menuItems],
      ...report.bestSellers.map((item) => [item.name, item.quantity]),
    ]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'dineflow-weekly-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return <section className="panel page-panel report-panel">
    <div className="list-toolbar"><div className="list-summary"><strong>Last 7 days</strong><span>Settled sales and order performance</span></div><button className="button button-secondary button-small" onClick={downloadReport} disabled={!report}><Download size={15} /> Export CSV</button></div>
    {report ? <div className="report-stats"><article><span>Revenue</span><strong>{money(report.revenue)}</strong></article><article><span>Paid orders</span><strong>{report.paidOrders}</strong></article><article><span>Average order</span><strong>{money(report.averageOrderValue)}</strong></article><article><span>Menu items</span><strong>{report.menuItems}</strong></article></div> : <p className="empty-state">Loading your report…</p>}
    {report && <div className="report-bestsellers"><h2>Best sellers</h2>{report.bestSellers.length ? report.bestSellers.map((item) => <div key={item.name}><span>{item.name}</span><strong>{item.quantity} sold</strong></div>) : <p>Paid item sales will appear here.</p>}</div>}
  </section>
}

function SettingsPage({ user, settings, onUpdate, onSave }) {
  return (
    <form className="panel page-panel settings-page" onSubmit={onSave}>
      <div className="list-toolbar"><div className="list-summary"><strong>Restaurant preferences</strong><span>Personalize this workspace for your team</span></div><button className="button button-primary button-small">Save changes</button></div>
      <div className="settings-grid">
        <label>Restaurant name<input name="restaurantName" required value={settings.restaurantName} onChange={onUpdate} /></label>
        <label>Location<input name="location" required value={settings.location} onChange={onUpdate} /></label>
        <label>Time zone<select name="timezone" value={settings.timezone} onChange={onUpdate}><option value="Asia/Kolkata">India Standard Time</option><option value="America/New_York">Eastern Time</option><option value="America/Chicago">Central Time</option><option value="America/Denver">Mountain Time</option><option value="America/Los_Angeles">Pacific Time</option></select></label>
        <label>Currency<select name="currency" value={settings.currency} onChange={onUpdate}><option value="INR">INR · ₹</option></select></label>
        <div className="account-setting"><span>Signed in account</span><strong>{user.name}</strong><small>{user.email} · {user.role}</small></div>
      </div>
      <div className="settings-section"><div><strong>Notifications</strong><span>Receive live alerts for the floor and kitchen.</span></div><label className="switch"><input name="notifications" type="checkbox" checked={settings.notifications} onChange={onUpdate} /><span /></label></div>
      <div className="settings-section"><div><strong>Table reset reminders</strong><span>Show reset actions when guests complete payment.</span></div><label className="switch"><input name="autoResetTables" type="checkbox" checked={settings.autoResetTables} onChange={onUpdate} /><span /></label></div>
    </form>
  )
}

function HelpPage({ onNavigate }) {
  const links = [
    ['Create an order', 'Choose a table and menu item, then send the order to the kitchen.', 'Orders'],
    ['Manage reservations', 'Add a booking, seat guests at an available table, or cancel it.', 'Reservations'],
    ['Close a bill', 'Open the order, record the payment, and the table resets for cleaning.', 'Orders'],
  ]
  return (
    <section className="panel page-panel help-page">
      <div className="help-hero"><div className="simple-icon"><CircleHelpIcon /></div><div><strong>How can we help?</strong><span>Quick guidance for everyday service.</span></div></div>
      <div className="help-grid">{links.map(([title, copy, page]) => <button key={title} onClick={() => onNavigate(page)}><div><strong>{title}</strong><p>{copy}</p></div><ArrowRight size={17} /></button>)}</div>
      <div className="help-note"><strong>Dineflow status</strong><span>Live updates are connected to the restaurant API.</span></div>
    </section>
  )
}

function CircleHelpIcon() {
  return <CircleCheck size={22} />
}

function TeamPage({ onError, onOpenDialog }) {
  const [staff, setStaff] = useState([])
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    apiRequest('/auth/staff').then((result) => { if (active) setStaff(result.users) }).catch((error) => { if (active) onError(error.message) })
    return () => { active = false }
  }, [onError, reload])
  return <section className="panel page-panel">
    <div className="list-toolbar"><div className="list-summary"><strong>Restaurant team</strong><span>{staff.length} active staff accounts</span></div><div className="toolbar-actions"><button className="button button-primary button-small" onClick={onOpenDialog}><Plus size={16} /> Add team member</button></div></div>
    <div className="team-list">{staff.map((member) => <div className="team-row" key={member.id}><Avatar initials={member.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()} color="green" /><div><strong>{member.name}</strong><span>{member.email}</span></div><StatusBadge>{member.role}</StatusBadge></div>)}{staff.length === 0 && <p className="empty-state">No staff accounts were found.</p>}</div>
    <button className="team-refresh" onClick={() => setReload((value) => value + 1)}>Refresh team</button>
  </section>
}

function SimplePage({ page }) {
  return <section className="panel simple-page"><div className="simple-icon"><TrendingUp size={22} /></div><h2>{page} is ready for you</h2><p>This area is not connected yet. Core restaurant workflows are available from the dashboard, orders, tables, menu, reservations, inventory, and kitchen views.</p></section>
}

function App() {
  const [activePage, setActivePage] = useState('Overview')
  const [query, setQuery] = useState('')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [dialog, setDialog] = useState('')
  const [paymentBill, setPaymentBill] = useState(null)
  const [orderPreset, setOrderPreset] = useState({ tableId: '', menuItemId: '' })
  const [workspaceSettings, setWorkspaceSettings] = useState(loadWorkspaceSettings)
  const [user, setUser] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getToken()))
  const [apiError, setApiError] = useState('')
  const noticeTimeout = useRef(null)
  const searchInputRef = useRef(null)
  const pageDescription = pageDescriptions[activePage] || 'Your restaurant, running smoothly.'
  const notify = useCallback((message) => {
    if (!message) return
    setNotice(message)
    window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(''), 3500)
  }, [])

  const handleDataError = useCallback((message) => {
    setApiError(message)
    if (message) notify(message)
  }, [notify])
  const data = useRestaurantData(user, handleDataError)

  function updateWorkspaceSettings(event) {
    const { name, type, checked, value } = event.target
    setWorkspaceSettings((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  function saveWorkspaceSettings(event) {
    event.preventDefault()
    localStorage.setItem(settingsKey, JSON.stringify(workspaceSettings))
    notify('Workspace settings saved.')
  }

  useEffect(() => {
    let active = true
    const handleUnauthorized = () => {
      signOut()
      setUser(null)
      setApiError('')
    }
    window.addEventListener('dineflow:unauthorized', handleUnauthorized)
    const token = getToken()
    if (token) {
      apiRequest('/auth/me', { token }).then((result) => {
        if (active) setUser(result.user)
      }).catch((error) => {
        if (error.status === 401) signOut()
        else setApiError(`Could not connect to Dineflow API: ${error.message}`)
      }).finally(() => {
        if (active) setCheckingAuth(false)
      })
    }
    return () => {
      active = false
      window.removeEventListener('dineflow:unauthorized', handleUnauthorized)
      window.clearTimeout(noticeTimeout.current)
    }
  }, [])

  useEffect(() => {
    function handleSearchShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleSearchShortcut)
    return () => window.removeEventListener('keydown', handleSearchShortcut)
  }, [])

  async function login(email, password) {
    const loggedInUser = await signIn(email, password)
    setActivePage('Overview')
    setUser(loggedInUser)
  }

  function logout() {
    signOut()
    setUser(null)
    setActivePage('Overview')
    setQuery('')
  }

  const navigate = (page) => {
    setActivePage(page)
    setQuery('')
    setMobileOpen(false)
  }

  const openOrder = (tableId = '', menuItemId = '', existingOrderId = '') => {
    setOrderPreset({ tableId, menuItemId, existingOrderId })
    setDialog('order')
  }
  const closeDialog = () => {
    setDialog('')
    setPaymentBill(null)
    setOrderPreset({ tableId: '', menuItemId: '' })
  }

  async function submitDialog(values) {
    const number = (value) => Number(value)
    const payment = dialog.startsWith('payment:')
    const action = dialog.startsWith('seat:') ? 'seat' : dialog
    const requests = {
      order: () => values.existingOrderId
        ? apiRequest(`/orders/${values.existingOrderId}/items`, { method: 'POST', body: { items: values.items, specialInstructions: values.specialInstructions || '' } })
        : apiRequest('/orders', { method: 'POST', body: { tableId: values.tableId, guestName: values.guestName, partySize: number(values.partySize), items: values.items, specialInstructions: values.specialInstructions || '' } }),
      table: () => apiRequest('/tables', { method: 'POST', body: { number: values.number.trim(), capacity: number(values.capacity) } }),
      menu: () => apiRequest('/menu', { method: 'POST', body: { name: values.name.trim(), category: values.category.trim(), price: number(values.price), description: values.description || '' } }),
      reservation: () => apiRequest('/reservations', { method: 'POST', body: { name: values.name.trim(), email: values.email || '', phone: values.phone || '', partySize: number(values.partySize), startsAt: new Date(values.startsAt).toISOString() } }),
      inventory: () => apiRequest('/inventory', { method: 'POST', body: { name: values.name.trim(), quantity: number(values.quantity), unit: values.unit.trim(), unitCost: number(values.unitCost), reorderLevel: number(values.reorderLevel) } }),
      staff: () => apiRequest('/auth/staff', { method: 'POST', body: { name: values.name.trim(), email: values.email.trim(), password: values.password, role: values.role } }),
      seat: () => apiRequest(`/reservations/${dialog.split(':')[1]}/status`, { method: 'PATCH', body: { status: 'seated', tableId: values.tableId } }),
    }
    if (payment) {
      const orderId = dialog.split(':')[1]
      if (values.paymentMethod === 'razorpay') {
        const { keyId, order: razorpayOrder } = await apiRequest(`/orders/${orderId}/payment/razorpay-order`, { method: 'POST', body: {} })
        const paymentResponse = await openRazorpayCheckout({
          keyId,
          order: razorpayOrder,
          guestName: data.orders.find((order) => order.recordId === orderId)?.guest || 'Walk-in',
          restaurantName: workspaceSettings.restaurantName,
        })
        await apiRequest(`/orders/${orderId}/payment/verify`, { method: 'POST', body: paymentResponse })
      } else {
        await apiRequest(`/orders/${orderId}/payment`, { method: 'POST', body: { paymentMethod: values.paymentMethod } })
      }
    } else {
      const result = await requests[action]()
      if (action === 'reservation') notify(`Reservation confirmed · Code ${result.reservation.code}`)
      else if (action === 'order') notify('Order sent to the kitchen.')
      else if (action === 'seat') notify('Guest seated and table updated.')
      else notify(`${action[0].toUpperCase()}${action.slice(1)} saved.`)
    }
    await data.refresh()
    if (payment) {
      const message = values.paymentMethod === 'razorpay' ? 'captured via Razorpay' : 'recorded'
      notify(`Payment of ${money(paymentBill.total)} ${message}; table sent for reset.`)
    }
  }

  async function advanceOrder(order, status) {
    try {
      await apiRequest(`/orders/${order.recordId}/status`, { method: 'PATCH', body: { status } })
      await data.refresh()
      notify(`Order moved to ${status}.`)
    } catch (error) {
      notify(error.message)
    }
  }

  async function updateTable(table, status) {
    try {
      await apiRequest(`/tables/${table.recordId}/status`, { method: 'PATCH', body: { status } })
      await data.refresh()
      notify(`Table T-${table.number} marked ${status}.`)
    } catch (error) {
      notify(error.message)
    }
  }

  async function toggleMenuItem(item) {
    try {
      await apiRequest(`/menu/${item.recordId}`, { method: 'PATCH', body: { available: !item.available } })
      await data.refresh()
      notify(`${item.name} ${item.available ? 'is now unavailable' : 'is available'}.`)
    } catch (error) {
      notify(error.message)
    }
  }

  async function cancelReservation(reservation) {
    try {
      await apiRequest(`/reservations/${reservation.recordId}/status`, { method: 'PATCH', body: { status: 'cancelled' } })
      await data.refresh()
      notify('Reservation cancelled.')
    } catch (error) {
      notify(error.message)
    }
  }

  async function adjustInventory(item, quantity) {
    try {
      await apiRequest(`/inventory/${item._id}`, { method: 'PATCH', body: { quantity } })
      await data.refresh()
      notify(`${item.name} stock updated.`)
    } catch (error) {
      notify(error.message)
    }
  }

  async function payOrder(order) {
    try {
      const { bill } = await apiRequest(`/orders/${order.recordId}/bill`, { method: 'POST', body: {} })
      setPaymentBill(bill)
      setDialog(`payment:${order.recordId}`)
    } catch (error) {
      notify(error.message)
    }
  }

  if (checkingAuth) return <div className="auth-loading"><span className="brand-mark"><UtensilsCrossed size={19} /></span><span>Connecting to Dineflow…</span></div>
  if (!user) return <LoginPage onLogin={login} connectionError={apiError} />

  const dialogKind = dialog.startsWith('payment:') ? 'payment' : dialog.startsWith('seat:') ? 'seat' : dialog
  const dialogData = dialogKind === 'payment'
    ? { ...data, orderId: dialog.split(':')[1], bill: paymentBill }
    : data

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={navigate} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} user={user} onLogout={logout} restaurantName={workspaceSettings.restaurantName} location={workspaceSettings.location} counts={{ orders: data.orders.length, reservations: data.reservations.length }} />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><MenuIcon size={20} /></button><div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{activePage}</strong></div></div>
          <div className="topbar-right">
            <label className="search-box"><Search size={16} /><input ref={searchInputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anything..." /><kbd>⌘ K</kbd></label>
            <button className={`notification-button ${notificationsOpen ? 'selected' : ''}`} onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="topbar-divider" /><div className="topbar-profile"><Avatar initials={user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()} color="green" /><div><strong>{user.name}</strong><span>{user.role}</span></div><ChevronDown size={15} /></div>
          </div>
          {notificationsOpen && <div className="notification-popover"><div className="notification-heading"><strong>Notifications</strong><button onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={15} /></button></div><div className="notification-item"><span className="notification-icon"><Bell size={15} /></span><div><strong>{data.orders.filter((order) => order.status === 'Pending').length} new kitchen orders</strong><span>Orders update in real time</span></div><i /></div><div className="notification-item"><span className="notification-icon warm"><Clock3 size={15} /></span><div><strong>{data.dashboard?.lowStock?.length || 0} low stock alerts</strong><span>Check inventory before the next service</span></div></div><button className="notification-footer" onClick={() => { setNotificationsOpen(false); navigate('Reservations') }}>View reservations <ArrowRight size={14} /></button></div>}
        </header>

        {apiError && <div className="api-warning"><span>{apiError}</span><button onClick={() => { setApiError(''); void data.refresh() }}>Retry</button></div>}
        <div className="page-content">
          {activePage === 'Overview' && <Overview query={query} dashboard={data.dashboard} orders={data.orders} reservations={data.reservations} user={user} onNavigate={navigate} onOpenDialog={() => openOrder()} />}
          {activePage !== 'Overview' && <>
            <div className="subpage-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> {workspaceSettings.restaurantName.toUpperCase()} · TODAY</div><h1>{activePage}</h1><p>{pageDescription}</p></div><div className="subpage-actions"><span className="button button-secondary"><CalendarDays size={16} /> {displayDate()} </span></div></div>
            {activePage === 'Orders' && <OrdersPage query={query} orders={data.orders} role={user.role} onAdvance={advanceOrder} onPay={payOrder} onOpenDialog={() => openOrder()} />}
            {activePage === 'Tables' && <TablesPage tables={data.tables} role={user.role} onStatusChange={updateTable} onOpenDialog={() => setDialog('table')} onOpenOrder={(tableId, existingOrderId) => openOrder(tableId, '', existingOrderId)} />}
            {activePage === 'Menu' && <MenuPage query={query} menu={data.menu} role={user.role} onOpenDialog={() => setDialog('menu')} onToggle={toggleMenuItem} onOpenOrder={(menuItemId) => openOrder('', menuItemId)} />}
            {activePage === 'Reservations' && <ReservationsPage reservations={data.reservations} role={user.role} onOpenDialog={() => setDialog('reservation')} onSeat={(reservation) => setDialog(`seat:${reservation.recordId}`)} onCancel={cancelReservation} />}
            {activePage === 'Kitchen' && <KitchenPage tickets={data.kitchenTickets} role={user.role} onAdvance={advanceOrder} />}
            {activePage === 'Inventory' && <InventoryPage inventory={data.inventory} onOpenDialog={() => setDialog('inventory')} onAdjust={adjustInventory} />}
            {activePage === 'Reports' && <ReportsPage onError={handleDataError} />}
            {activePage === 'Team' && <TeamPage onError={handleDataError} onOpenDialog={() => setDialog('staff')} />}
            {activePage === 'Settings' && <SettingsPage user={user} settings={workspaceSettings} onUpdate={updateWorkspaceSettings} onSave={saveWorkspaceSettings} />}
            {activePage === 'Help center' && <HelpPage onNavigate={navigate} />}
            {!['Orders', 'Tables', 'Menu', 'Reservations', 'Kitchen', 'Inventory', 'Reports', 'Team', 'Settings', 'Help center'].includes(activePage) && <SimplePage page={activePage} />}
          </>}
        </div>
        <footer className="app-footer"><span>© 2026 Dineflow</span><span className={apiError ? 'connection-offline' : ''}><i /> {apiError ? 'API connection issue' : 'Restaurant workspace'}</span><button onClick={() => notify('Live updates refresh as orders, tables, and reservations change.')}>Need a hand? <ArrowRight size={13} /></button></footer>
      </main>
      {dialog && <ActionDialog key={dialog} kind={dialogKind} data={dialogData} initialTableId={orderPreset.tableId} initialMenuItemId={orderPreset.menuItemId} existingOrderId={orderPreset.existingOrderId} onClose={closeDialog} onSubmit={submitDialog} />}
      {notice && <div className="toast"><span><Check size={15} /></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={14} /></button></div>}
    </div>
  )
}

export default App
