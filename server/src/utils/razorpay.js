import { createHmac, timingSafeEqual } from 'node:crypto'
import { config } from '../config.js'
import { HttpError } from './http.js'

export function toRazorpayPaise(amount) {
  const paise = Math.round(Number(amount) * 100)
  if (!Number.isSafeInteger(paise) || paise < 100) {
    throw new HttpError(400, 'Razorpay payments must be at least ₹1.00')
  }
  return paise
}

export function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  if (
    typeof orderId !== 'string'
    || typeof paymentId !== 'string'
    || typeof signature !== 'string'
    || !/^[a-f0-9]{64}$/i.test(signature)
    || typeof secret !== 'string'
    || !secret
  ) return false

  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest()
  const received = Buffer.from(signature, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

export async function razorpayRequest(path, { method = 'GET', body } = {}) {
  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    throw new HttpError(409, 'Online payments are not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env and restart the API.')
  }

  const headers = {
    Authorization: `Basic ${Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64')}`,
    Accept: 'application/json',
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(`https://api.razorpay.com/v1/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
  } catch {
    throw new HttpError(424, 'Could not connect to Razorpay. Check the server connection and try again.')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new HttpError(424, 'Razorpay returned an invalid response.')
  }
  if (!response.ok) {
    const message = typeof payload.error?.description === 'string'
      ? payload.error.description
      : 'Razorpay could not complete the request.'
    throw new HttpError(424, message)
  }
  return payload
}
