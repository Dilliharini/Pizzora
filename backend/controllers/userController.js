import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import escapeRegex from '../utils/escapeRegex.js'
import { setAuthCookie, signToken } from '../utils/token.js'
import { isPassword, isString, PASSWORD_MIN } from '../utils/validators.js'

// GET /api/users/me
export const getMe = (req, res) => res.json({ success: true, user: req.user })

// PATCH /api/users/me   { name?, phone? }
export const updateMe = async (req, res) => {
  const { name, phone } = req.body ?? {}
  const errors = []
  if (name !== undefined && !isString(name, { min: 2, max: 80 })) {
    errors.push({ field: 'name', message: 'Name must be 2-80 characters' })
  }
  if (phone !== undefined && !(typeof phone === 'string' && /^[0-9+()\-\s]{0,20}$/.test(phone))) {
    errors.push({ field: 'phone', message: 'Phone may contain digits, spaces, + ( ) - (max 20 characters)' })
  }
  if (errors.length) throw ApiError.badRequest('Validation failed', errors)

  if (name !== undefined) req.user.name = name
  if (phone !== undefined) req.user.phone = phone
  await req.user.save()
  res.json({ success: true, message: 'Profile updated', user: req.user })
}

// PATCH /api/users/me/password   { currentPassword, newPassword }
export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {}
  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw ApiError.badRequest('Current password is required')
  }
  if (!isPassword(newPassword)) {
    throw ApiError.badRequest(`New password must be at least ${PASSWORD_MIN} characters (max 72 bytes)`)
  }
  const user = await User.findById(req.user._id).select('+password')
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.unauthorized('Current password is incorrect')
  }
  user.password = newPassword // hashed by the model's pre-save hook
  await user.save()
  setAuthCookie(res, signToken(user))
  res.json({ success: true, message: 'Password changed' })
}

// GET /api/users?page=1&limit=20&search=&role=     (admin)
export const listUsers = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100)
  const filter = {}
  if (['customer', 'admin'].includes(req.query.role)) filter.role = req.query.role
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const rx = new RegExp(escapeRegex(req.query.search.trim().slice(0, 50)), 'i')
    filter.$or = [{ name: rx }, { email: rx }]
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ])
  res.json({ success: true, total, page, pages: Math.ceil(total / limit) || 1, users })
}

// GET /api/users/:id     (admin)
export const getUser = async (req, res) => {
  const user = await User.findById(req.params.id)
  if (!user) throw ApiError.notFound('User not found')
  res.json({ success: true, user })
}

// PATCH /api/users/:id/status   { isActive: boolean }     (admin)
export const setUserStatus = async (req, res) => {
  const { isActive } = req.body ?? {}
  if (typeof isActive !== 'boolean') throw ApiError.badRequest('isActive (true/false) is required')
  if (String(req.user._id) === req.params.id) {
    throw ApiError.badRequest('You cannot change your own account status')
  }
  const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true })
  if (!user) throw ApiError.notFound('User not found')
  res.json({ success: true, message: isActive ? 'User activated' : 'User deactivated', user })
}
