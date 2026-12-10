import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { isEmail, isPassword, isString, PASSWORD_MIN } from '../utils/validators.js'

// Compared against when the email is unknown, so "no such user" and "wrong password"
// take about the same time (prevents account enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('pizzora-timing-equalizer', 12)

export async function registerCustomer({ name, email, password } = {}) {
  const errors = []
  if (!isString(name, { min: 2, max: 80 })) errors.push({ field: 'name', message: 'Name must be 2-80 characters' })
  if (!isEmail(email)) errors.push({ field: 'email', message: 'Please provide a valid email address' })
  if (!isPassword(password)) {
    errors.push({ field: 'password', message: `Password must be at least ${PASSWORD_MIN} characters (max 72 bytes)` })
  }
  if (errors.length) throw ApiError.badRequest('Validation failed', errors)

  const normalizedEmail = email.trim().toLowerCase()
  if (await User.exists({ email: normalizedEmail })) {
    throw ApiError.conflict('An account with this email already exists')
  }
  // role is never taken from the request: public sign-ups are always customers.
  return User.create({ name, email: normalizedEmail, password, role: 'customer' })
}

export async function verifyCredentials({ email, password } = {}) {
  if (!isEmail(email) || typeof password !== 'string' || !password) {
    throw ApiError.badRequest('Email and password are required')
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password')
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH)
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password')
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated')

  await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() })
  return user
}
