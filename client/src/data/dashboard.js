export const navigation = [
  {
    label: 'WORKSPACE',
    items: [
      { name: 'Overview', icon: 'overview' },
      { name: 'Orders', icon: 'orders', count: '12' },
      { name: 'Tables', icon: 'tables' },
      { name: 'Menu', icon: 'menu' },
      { name: 'Reservations', icon: 'reservations', count: '4' },
      { name: 'Kitchen', icon: 'kitchen', live: true },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { name: 'Inventory', icon: 'inventory' },
      { name: 'Reports', icon: 'reports' },
      { name: 'Team', icon: 'team' },
    ],
  },
]

export const chartData = [
  { day: 'Mon', current: 2180, previous: 1680 },
  { day: 'Tue', current: 2860, previous: 2020 },
  { day: 'Wed', current: 2440, previous: 1840 },
  { day: 'Thu', current: 3520, previous: 2470 },
  { day: 'Fri', current: 3180, previous: 2200 },
  { day: 'Sat', current: 4260, previous: 3010 },
  { day: 'Sun', current: 3740, previous: 2640 },
]

export const orders = [
  { id: '#DF-2048', guest: 'Olivia Rhye', initials: 'OR', color: 'lavender', items: 'Truffle pasta, 2 more', table: 'T-08', time: '12:42 PM', total: '$68.50', status: 'Preparing' },
  { id: '#DF-2047', guest: 'Phoenix Baker', initials: 'PB', color: 'peach', items: 'Grilled salmon', table: 'T-03', time: '12:38 PM', total: '$42.00', status: 'Ready' },
  { id: '#DF-2046', guest: 'Lana Steiner', initials: 'LS', color: 'blue', items: 'Burrata salad, 1 more', table: 'T-11', time: '12:34 PM', total: '$36.75', status: 'Served' },
  { id: '#DF-2045', guest: 'Demi Wilkinson', initials: 'DW', color: 'pink', items: 'Mushroom risotto', table: 'T-02', time: '12:29 PM', total: '$29.00', status: 'Preparing' },
  { id: '#DF-2044', guest: 'Candice Wu', initials: 'CW', color: 'mint', items: 'Steak frites, 2 more', table: 'T-06', time: '12:21 PM', total: '$84.25', status: 'Served' },
]

export const tables = [
  { number: '01', seats: 2, status: 'Occupied', guest: 'Olivia Rhye', time: '00:32' },
  { number: '02', seats: 4, status: 'Occupied', guest: 'Demi Wilkinson', time: '00:48' },
  { number: '03', seats: 2, status: 'Reserved', guest: 'Phoenix Baker', time: '12:55 PM' },
  { number: '04', seats: 6, status: 'Available', guest: '', time: '' },
  { number: '05', seats: 4, status: 'Available', guest: '', time: '' },
  { number: '06', seats: 4, status: 'Occupied', guest: 'Candice Wu', time: '01:12' },
  { number: '07', seats: 2, status: 'Available', guest: '', time: '' },
  { number: '08', seats: 4, status: 'Occupied', guest: 'Olivia Rhye', time: '00:26' },
  { number: '09', seats: 6, status: 'Cleaning', guest: '', time: '' },
  { number: '10', seats: 2, status: 'Available', guest: '', time: '' },
  { number: '11', seats: 4, status: 'Occupied', guest: 'Lana Steiner', time: '00:54' },
  { number: '12', seats: 4, status: 'Reserved', guest: 'Mia Chen', time: '1:15 PM' },
]

export const menuItems = [
  { name: 'Wild mushroom risotto', category: 'Mains', price: '$24.00', available: true, sold: 38 },
  { name: 'Burrata & heirloom tomato', category: 'Starters', price: '$16.50', available: true, sold: 31 },
  { name: 'Truffle tagliatelle', category: 'Mains', price: '$28.00', available: true, sold: 27 },
  { name: 'Pan-seared salmon', category: 'Mains', price: '$32.00', available: true, sold: 24 },
  { name: 'Pistachio panna cotta', category: 'Desserts', price: '$12.00', available: false, sold: 19 },
]

export const reservations = [
  { name: 'Mia Chen', initials: 'MC', party: 4, time: '1:15 PM', table: 'T-12', status: 'Confirmed' },
  { name: 'Ethan Wright', initials: 'EW', party: 2, time: '1:30 PM', table: 'T-07', status: 'Confirmed' },
  { name: 'Sofia Martinez', initials: 'SM', party: 6, time: '2:00 PM', table: 'T-04', status: 'Seated' },
  { name: 'Noah Kim', initials: 'NK', party: 3, time: '2:30 PM', table: 'T-10', status: 'Awaiting' },
]

export const kitchenTickets = [
  { id: 'KOT-1092', table: 'T-08', time: '4 min ago', status: 'Preparing', items: ['Truffle tagliatelle × 2', 'Burrata & heirloom tomato', 'Sparkling water × 2'], note: 'One pasta, no parmesan' },
  { id: 'KOT-1091', table: 'T-03', time: '8 min ago', status: 'Ready', items: ['Pan-seared salmon', 'Garden greens'], note: '' },
  { id: 'KOT-1090', table: 'T-11', time: '11 min ago', status: 'Pending', items: ['Wild mushroom risotto', 'House lemonade'], note: 'Dressing on the side' },
]
