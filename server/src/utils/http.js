import mongoose from 'mongoose'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

export function isValidId(id) {
  return mongoose.isValidObjectId(id)
}

export function validateId(id, label = 'id') {
  if (!isValidId(id)) throw new HttpError(400, `Invalid ${label}`)
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function handleError(error, _req, res, _next) {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must contain valid JSON' })
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body exceeds the 100 KB limit' })
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ error: error.message })
  }
  if (error?.code === 11000) {
    return res.status(409).json({ error: 'A record with that value already exists' })
  }
  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: 'Invalid identifier or value' })
  }
  const status = Number.isInteger(error.status) ? error.status : 500
  if (status >= 500) console.error(error)
  return res.status(status).json({ error: status >= 500 ? 'Internal server error' : error.message })
}
