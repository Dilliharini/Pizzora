import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { EMAIL_RE } from '../utils/validators.js'

export const ROLES = ['customer', 'admin']
export const BCRYPT_ROUNDS = 12

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [EMAIL_RE, 'Please provide a valid email address'],
    },
    // Stores the bcrypt hash only. Excluded from queries unless explicitly selected.
    password: { type: String, required: [true, 'Password is required'], select: false },
    phone: { type: String, trim: true, maxlength: [20, 'Phone must be at most 20 characters'] },
    role: { type: String, enum: ROLES, default: 'customer' },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id)
        delete ret._id
        delete ret.__v
        delete ret.password
        return ret
      },
    },
  }
)

// Hash on create and whenever the password is changed. Never store plain text.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS)
})

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password)
}

export default mongoose.model('User', userSchema)
