import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { User } from '../models/index.js'
import { asyncHandler, HttpError } from '../utils/http.js'

export const authenticate = asyncHandler(async (req, _res, next) => {
  const [scheme, token] = (req.get('authorization') || '').split(' ')
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Sign in to continue')

  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch {
    throw new HttpError(401, 'Your session is invalid or has expired')
  }

  const user = await User.findById(payload.sub)
  if (!user || !user.active) throw new HttpError(401, 'This account is unavailable')
  req.user = user
  next()
})

export function allowRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission to perform this action'))
    }
    return next()
  }
}
