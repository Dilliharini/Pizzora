import { registerCustomer, verifyCredentials } from '../services/authService.js'
import ApiError from '../utils/ApiError.js'
import { clearAuthCookie, setAuthCookie, signToken } from '../utils/token.js'

// Sets the session cookie and returns { user } (the shape the frontend AuthContext expects).
function respondWithSession(res, status, message, user) {
  setAuthCookie(res, signToken(user))
  res.status(status).json({ success: true, message, user })
}

// POST /api/auth/register
export const register = async (req, res) => {
  const user = await registerCustomer(req.body ?? {})
  respondWithSession(res, 201, 'Account created', user)
}

// POST /api/auth/login
export const login = async (req, res) => {
  const user = await verifyCredentials(req.body ?? {})
  respondWithSession(res, 200, 'Logged in', user)
}

// POST /api/auth/admin/login
export const adminLogin = async (req, res) => {
  const user = await verifyCredentials(req.body ?? {})
  if (user.role !== 'admin') throw ApiError.forbidden('This account does not have admin access')
  respondWithSession(res, 200, 'Admin logged in', user)
}

// POST /api/auth/logout
export const logout = (_req, res) => {
  clearAuthCookie(res)
  res.json({ success: true, message: 'Logged out' })
}

// GET /api/auth/me
export const me = (req, res) => {
  res.json({ success: true, user: req.user })
}

// POST /api/auth/forgot-password
// Needs an email provider, which is not part of this phase. Fail honestly instead of
// pretending an email was sent.
export const forgotPassword = () => {
  throw new ApiError(501, 'Password reset by email is not available yet')
}
