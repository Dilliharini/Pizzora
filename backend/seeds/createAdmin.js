// Usage: npm run seed:admin
// Creates the first admin account (public sign-up can only create customers).
// Reads ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from backend/.env, so the password is
// never typed into a command line or committed. Remove ADMIN_PASSWORD from .env afterwards.
// If the email already exists, that account is promoted to admin and its password is reset.
import '../config/env.js'
import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import User from '../models/User.js'
import { isEmail, isPassword, isString } from '../utils/validators.js'

async function run() {
  const { ADMIN_NAME = 'PIZZORA Admin', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  if (!isEmail(ADMIN_EMAIL) || !isPassword(ADMIN_PASSWORD, 8) || !isString(ADMIN_NAME, { min: 2, max: 80 })) {
    throw new Error('Set ADMIN_EMAIL (valid email) and ADMIN_PASSWORD (8+ characters) in backend/.env first.')
  }
  await connectDB()
  const email = ADMIN_EMAIL.trim().toLowerCase()
  let user = await User.findOne({ email }).select('+password')
  if (user) {
    user.role = 'admin'
    user.isActive = true
    user.password = ADMIN_PASSWORD
    await user.save()
    console.log(`[admin] Existing account ${email} promoted to admin and password reset`)
  } else {
    user = await User.create({ name: ADMIN_NAME.trim(), email, password: ADMIN_PASSWORD, role: 'admin' })
    console.log(`[admin] Admin account created: ${email}`)
  }
  console.log('[admin] Now remove ADMIN_PASSWORD from backend/.env.')
}

run()
  .catch((err) => {
    console.error(`[admin] Failed: ${err.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await disconnectDB()
  })
