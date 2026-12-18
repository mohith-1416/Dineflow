import {
  BarChart3,
  Boxes,
  CalendarDays,
  ChefHat,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Settings2,
  ShoppingBag,
  Table2,
  UsersRound,
  UtensilsCrossed,
} from 'lucide-react'
import { navigation } from '../data/dashboard'

const icons = {
  overview: LayoutDashboard,
  orders: ShoppingBag,
  tables: Table2,
  menu: UtensilsCrossed,
  reservations: CalendarDays,
  kitchen: ChefHat,
  inventory: Boxes,
  reports: BarChart3,
  team: UsersRound,
}

export default function Sidebar({ activePage, onNavigate, mobileOpen, onClose, user, onLogout, restaurantName, location, counts = {} }) {
  const visibleNavigation = user?.role === 'admin'
    ? navigation
    : navigation.map((group) => ({ ...group, items: group.items.filter((item) => !['Inventory', 'Reports', 'Team'].includes(item.name)) })).filter((group) => group.items.length > 0)
  const initials = user?.name?.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || 'DF'

  return (
    <>
      {mobileOpen && <button className="sidebar-backdrop" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark"><UtensilsCrossed size={19} strokeWidth={2.2} /></span>
          <span className="brand-name">dineflow<span>.</span></span>
        </a>

        <div className="restaurant-switcher">
          <div className="restaurant-avatar">{restaurantName?.[0]?.toUpperCase() || 'R'}</div>
          <div className="restaurant-copy">
            <strong>{restaurantName}</strong>
            <span>{location}</span>
          </div>
          <span className="switcher-chevron">⌄</span>
        </div>

        <nav className="side-nav" aria-label="Main navigation">
          {visibleNavigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>
              {group.items.map((item) => {
                const Icon = icons[item.icon]
                return (
                  <button
                    className={`nav-item ${activePage === item.name ? 'active' : ''}`}
                    key={item.name}
                    onClick={() => {
                      onNavigate(item.name)
                      onClose()
                    }}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{item.name}</span>
                    {item.name === 'Orders' && counts.orders > 0 && <span className="nav-count">{counts.orders}</span>}
                    {item.name === 'Reservations' && counts.reservations > 0 && <span className="nav-count">{counts.reservations}</span>}
                    {item.live && <span className="live-dot" />}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item support-link" onClick={() => onNavigate('Help center')}>
            <CircleHelp size={18} strokeWidth={1.8} /><span>Help center</span>
          </button>
          <button className="nav-item support-link" onClick={() => onNavigate('Settings')}>
            <Settings2 size={18} strokeWidth={1.8} /><span>Settings</span>
          </button>
          <div className="sidebar-divider" />
          <div className="profile-row">
            <div className="profile-avatar">{initials}</div>
            <div className="profile-copy"><strong>{user?.name}</strong><span>{user?.role}</span></div>
          </div>
          <button className="logout-button" onClick={onLogout}><LogOut size={17} /><span>Sign out</span></button>
        </div>
      </aside>
    </>
  )
}
