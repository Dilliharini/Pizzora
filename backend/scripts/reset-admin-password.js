import '../config/env.js'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connectDB, disconnectDB } from '../config/db.js'
import User, { BCRYPT_ROUNDS } from '../models/User.js'
import { isPassword } from '../utils/validators.js'

const ADMIN_EMAIL = 'sdilliharini@gmail.com'

async function run() {
  const password = process.env.PIZZORA_ADMIN_NEW_PASSWORD
  delete process.env.PIZZORA_ADMIN_NEW_PASSWORD

  if (!isPassword(password, 16)) {
    throw new Error('Provide a password of at least 16 characters using the secure local prompt.')
  }

  await connectDB()

  const admin = await User.findOne({ email: ADMIN_EMAIL, role: 'admin' }).select('_id')
  if (!admin) {
    throw new Error('The existing admin account was not found; no account was changed.')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const result = await User.updateOne(
    { _id: admin._id, role: 'admin' },
    { $set: { password: passwordHash } }
  )

  if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
    throw new Error('Password update was not confirmed; verify the database state before retrying.')
  }

  console.log('[admin] Password updated for the existing admin account. The account and role were preserved.')
}

run()
  .catch((err) => {
    console.error(`[admin] Password reset failed: ${err.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await disconnectDB()
  })
