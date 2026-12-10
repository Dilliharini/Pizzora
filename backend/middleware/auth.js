import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { COOKIE_NAME, verifyToken } from '../utils/token.js'

// Session cookie first (the browser frontend); Bearer header as a fallback (Postman, scripts).
function extractToken(req) {
  if (req.cookies?.[COOKIE_NAME]) return req.cookies[COOKIE_NAME]
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7).trim()
  return null
}

// Resolves the user for a token, or returns null if it is missing/invalid/stale.
// The user is re-loaded from the database every time, so deactivating an account or
// changing a role takes effect immediately instead of waiting for the token to expire.
async function resolveUser(req) {
  const token = extractToken(req)
  if (!token) return null
  try {
    const payload = verifyToken(token)
    const user = await User.findById(payload.sub)
    return user && user.isActive ? user : null
  } catch {
    return null
  }
}

export async function protect(req, _res, next) {
  const user = await resolveUser(req)
  if (!user) throw ApiError.unauthorized('Please log in to continue')
  req.user = user
  next()
}

// For public routes that behave differently for admins (e.g. listing unavailable items).
export async function optionalAuth(req, _res, next) {
  req.user = await resolveUser(req)
  next()
}

export const restrictTo =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden('You do not have permission to perform this action')
    }
    next()
  }
