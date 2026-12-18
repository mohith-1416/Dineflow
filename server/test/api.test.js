import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/dineflow-tests'
process.env.JWT_SECRET = 'a-test-secret-long-enough-to-satisfy-config-validation'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'

const [{ createApp }, { default: request }, { calculateBill }, { HttpError }, { toRazorpayPaise, verifyRazorpaySignature }] = await Promise.all([
  import('../src/app.js'),
  import('supertest'),
  import('../src/utils/billing.js'),
  import('../src/utils/http.js'),
  import('../src/utils/razorpay.js'),
])
const app = createApp()

test('health endpoint reports API status', async () => {
  const response = await request(app).get('/api/health').expect(200)
  assert.deepEqual(response.body, { status: 'ok', service: 'dineflow-api' })
})

test('protected API routes reject unauthenticated requests', async () => {
  await request(app).get('/api/orders').expect(401, { error: 'Sign in to continue' })
  await request(app).post('/api/orders/000000000000000000000000/items').send({ items: [] }).expect(401, { error: 'Sign in to continue' })
  await request(app).post('/api/orders/000000000000000000000000/payment/razorpay-order').send({}).expect(401, { error: 'Sign in to continue' })
  await request(app).post('/api/orders/000000000000000000000000/payment/verify').send({}).expect(401, { error: 'Sign in to continue' })
})

test('login validates required credentials before database access', async () => {
  await request(app).post('/api/auth/login').send({}).expect(400, { error: 'Email and password are required' })
})

test('malformed JSON receives a client error', async () => {
  await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{').expect(400, { error: 'Request body must contain valid JSON' })
})

test('unknown API routes return a clear 404', async () => {
  await request(app).get('/api/not-a-route').expect(404, { error: 'Route not found' })
})

test('billing calculates service, tax, and discount with two-decimal rounding', () => {
  const bill = calculateBill([{ price: 25, quantity: 2 }], {
    serviceChargeRate: 0.05,
    taxRate: 0.08,
    discount: 5,
  })
  assert.deepEqual(bill, { subtotal: 50, serviceCharge: 2.5, tax: 4.2, discount: 5, total: 51.7 })
})

test('billing rejects discounts above the calculated total', () => {
  assert.throws(
    () => calculateBill([{ price: 10, quantity: 1 }], { discount: 100 }),
    (error) => error instanceof HttpError && error.status === 400,
  )
})

test('Razorpay amounts are converted to paise and reject amounts below one rupee', () => {
  assert.equal(toRazorpayPaise(24.35), 2435)
  assert.throws(() => toRazorpayPaise(0.99), (error) => error instanceof HttpError && error.status === 400)
})

test('Razorpay signatures are verified against the server order and payment ids', () => {
  const orderId = 'order_test'
  const paymentId = 'pay_test'
  const secret = 'razorpay-test-secret'
  const signature = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex')

  assert.equal(verifyRazorpaySignature(orderId, paymentId, signature, secret), true)
  assert.equal(verifyRazorpaySignature(orderId, paymentId, signature, 'wrong-secret'), false)
  assert.equal(verifyRazorpaySignature(orderId, paymentId, 'invalid', secret), false)
})
