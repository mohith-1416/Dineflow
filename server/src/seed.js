import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { closeDatabase, connectDatabase } from './db.js'
import { User, MenuItem, DiningTable, InventoryItem } from './models/index.js'

const adminEmail = process.env.SEED_ADMIN_EMAIL
const adminPassword = process.env.SEED_ADMIN_PASSWORD
if (!adminEmail || !adminPassword || adminPassword.length < 12) {
  throw new Error('Set SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD of at least 12 characters in server/.env')
}

await connectDatabase()
const passwordHash = await bcrypt.hash(adminPassword, 12)
await User.updateOne(
  { email: adminEmail.toLowerCase() },
  { $set: { passwordHash, name: 'Reddy' }, $setOnInsert: { email: adminEmail.toLowerCase(), role: 'admin' } },
  { upsert: true },
)

const legacyMenuNames = [
  'Wild mushroom risotto',
  'Burrata & heirloom tomato',
  'Truffle tagliatelle',
  'Pan-seared salmon',
  'Pistachio panna cotta',
  'Garden greens',
]
await MenuItem.deleteMany({ name: { $in: legacyMenuNames } })

const seedMenu = [
  { name: 'Paneer Tikka', category: 'Starters', price: 420, description: 'Vegetarian · tandoor-grilled paneer, peppers, mint chutney' },
  { name: 'Chicken Tikka', category: 'Starters', price: 580, description: 'Non-vegetarian · yogurt-marinated chicken, charred in the tandoor' },
  { name: 'Tandoori Prawns', category: 'Starters', price: 890, description: 'Non-vegetarian · jumbo prawns, ajwain, lemon' },
  { name: 'Butter Chicken', category: 'Mains', price: 720, description: 'Non-vegetarian · tandoori chicken in a rich tomato-butter gravy' },
  { name: 'Hyderabadi Chicken Biryani', category: 'Biryani', price: 680, description: 'Non-vegetarian · dum-cooked basmati rice, chicken, raita' },
  { name: 'Dal Makhani', category: 'Mains', price: 460, description: 'Vegetarian · slow-cooked black lentils, cream, and spices' },
  { name: 'Masala Dosa', category: 'Mains', price: 320, description: 'Vegetarian · crisp rice crepe, spiced potato, sambar' },
  { name: 'Gulab Jamun', category: 'Desserts', price: 220, description: 'Vegetarian · warm milk dumplings, cardamom syrup' },
  { name: 'Mango Lassi', category: 'Beverages', price: 250, description: 'Vegetarian · Alphonso mango, yogurt, cardamom' },
]
for (const item of seedMenu) {
  await MenuItem.updateOne(
    { name: item.name },
    { $set: { ...item, available: true }, $setOnInsert: { soldToday: 0 } },
    { upsert: true },
  )
}

const seedTables = Array.from({ length: 12 }, (_, index) => ({
  number: `T-${String(index + 1).padStart(2, '0')}`,
  capacity: [2, 4, 2, 6, 4, 4, 2, 4, 6, 2, 4, 4][index],
}))
for (const table of seedTables) await DiningTable.updateOne({ number: table.number }, { $setOnInsert: table }, { upsert: true })

const legacyInventoryNames = ['Wild-caught salmon', 'Heirloom tomatoes', 'Fresh pasta', 'Wild mushrooms']
await InventoryItem.deleteMany({ name: { $in: legacyInventoryNames } })

const seedInventory = [
  { name: 'Basmati rice', quantity: 25, unit: 'kg', unitCost: 120, reorderLevel: 8 },
  { name: 'Chicken', quantity: 18, unit: 'kg', unitCost: 320, reorderLevel: 6 },
  { name: 'Prawns', quantity: 6, unit: 'kg', unitCost: 780, reorderLevel: 2 },
  { name: 'Paneer', quantity: 10, unit: 'kg', unitCost: 420, reorderLevel: 3 },
  { name: 'Yogurt', quantity: 12, unit: 'kg', unitCost: 85, reorderLevel: 4 },
  { name: 'Tomatoes', quantity: 15, unit: 'kg', unitCost: 45, reorderLevel: 5 },
  { name: 'Butter', quantity: 5, unit: 'kg', unitCost: 600, reorderLevel: 2 },
  { name: 'Cream', quantity: 8, unit: 'L', unitCost: 240, reorderLevel: 3 },
  { name: 'Black lentils', quantity: 12, unit: 'kg', unitCost: 200, reorderLevel: 4 },
  { name: 'Potatoes', quantity: 20, unit: 'kg', unitCost: 40, reorderLevel: 8 },
  { name: 'Dosa batter', quantity: 12, unit: 'kg', unitCost: 100, reorderLevel: 4 },
  { name: 'Mangoes', quantity: 10, unit: 'kg', unitCost: 160, reorderLevel: 3 },
  { name: 'Khoya', quantity: 4, unit: 'kg', unitCost: 340, reorderLevel: 1 },
  { name: 'Onions', quantity: 10, unit: 'kg', unitCost: 45, reorderLevel: 4 },
  { name: 'Bell peppers', quantity: 6, unit: 'kg', unitCost: 120, reorderLevel: 2 },
]
for (const item of seedInventory) {
  const { quantity, ...inventoryDetails } = item
  await InventoryItem.updateOne(
    { name: item.name },
    { $set: inventoryDetails, $setOnInsert: { quantity } },
    { upsert: true },
  )
}

console.log(`Dineflow seed complete. Sign in with ${adminEmail} and the password from SEED_ADMIN_PASSWORD.`)
await closeDatabase()
