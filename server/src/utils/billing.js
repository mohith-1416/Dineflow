import { HttpError } from './http.js'

export function calculateBill(items, rates = {}) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const serviceChargeRate = rates.serviceChargeRate ?? 0.05
  const taxRate = rates.taxRate ?? 0.08
  const discount = rates.discount ?? 0
  const serviceCharge = roundMoney(subtotal * serviceChargeRate)
  const tax = roundMoney((subtotal + serviceCharge) * taxRate)
  const total = roundMoney(subtotal + serviceCharge + tax - discount)

  if (!items.length || items.some((item) => item.quantity < 1 || item.price < 0)) {
    throw new HttpError(400, 'Add valid order items before calculating a bill')
  }
  if (discount < 0 || discount > subtotal + serviceCharge + tax) {
    throw new HttpError(400, 'Discount must be non-negative and no greater than the bill total')
  }

  return { subtotal: roundMoney(subtotal), serviceCharge, tax, discount: roundMoney(discount), total }
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}
