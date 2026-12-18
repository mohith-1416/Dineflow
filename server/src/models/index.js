import mongoose from 'mongoose'

const { Schema, model } = mongoose

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'waiter', 'kitchen'], required: true },
  active: { type: Boolean, default: true },
}, { timestamps: true })

const menuItemSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, default: '', maxlength: 500 },
  price: { type: Number, required: true, min: 0 },
  available: { type: Boolean, default: true },
  soldToday: { type: Number, default: 0, min: 0 },
}, { timestamps: true })
menuItemSchema.index({ name: 'text', category: 'text' })

const tableSchema = new Schema({
  number: { type: String, required: true, unique: true, trim: true },
  capacity: { type: Number, required: true, min: 1, max: 30 },
  status: { type: String, enum: ['available', 'reserved', 'occupied', 'cleaning'], default: 'available' },
  currentOrder: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
}, { timestamps: true })

const reservationSchema = new Schema({
  code: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, default: '', lowercase: true, trim: true },
  phone: { type: String, default: '', trim: true },
  partySize: { type: Number, required: true, min: 1, max: 30 },
  table: { type: Schema.Types.ObjectId, ref: 'Table', default: null },
  startsAt: { type: Date, required: true },
  status: { type: String, enum: ['confirmed', 'seated', 'cancelled', 'completed'], default: 'confirmed' },
}, { timestamps: true })

const orderItemSchema = new Schema({
  menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem', default: null },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1, max: 100 },
  specialInstructions: { type: String, default: '', maxlength: 300 },
}, { _id: false })

const billSchema = new Schema({
  subtotal: { type: Number, required: true },
  tax: { type: Number, required: true },
  serviceCharge: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  total: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['cash', 'card', 'upi', 'razorpay'], default: null },
  paymentStatus: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
  paidAt: { type: Date, default: null },
  razorpayOrderId: { type: String, default: null },
  razorpayPaymentId: { type: String, default: null },
}, { _id: false })

const orderSchema = new Schema({
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true },
  guestName: { type: String, trim: true, maxlength: 100, default: 'Walk-in' },
  partySize: { type: Number, min: 1, max: 30, default: 1 },
  items: { type: [orderItemSchema], validate: [(items) => items.length > 0, 'Order must contain at least one item'] },
  status: { type: String, enum: ['pending', 'preparing', 'ready', 'served'], default: 'pending' },
  specialInstructions: { type: String, default: '', maxlength: 500 },
  bill: { type: billSchema, default: null },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

const inventorySchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, required: true, trim: true, maxlength: 30 },
  unitCost: { type: Number, default: 0, min: 0 },
  reorderLevel: { type: Number, required: true, min: 0 },
}, { timestamps: true })

export const User = model('User', userSchema)
export const MenuItem = model('MenuItem', menuItemSchema)
export const DiningTable = model('Table', tableSchema)
export const Reservation = model('Reservation', reservationSchema)
export const Order = model('Order', orderSchema)
export const InventoryItem = model('InventoryItem', inventorySchema)
