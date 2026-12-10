import mongoose from 'mongoose'
import { SLUG_RE } from '../utils/slugify.js'

const categorySchema = new mongoose.Schema(
  {
    // The slug doubles as the public id (matches the frontend's string ids).
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: SLUG_RE },
    name: { type: String, required: [true, 'Category name is required'], trim: true, minlength: 2, maxlength: 50 },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret.slug
        delete ret._id
        delete ret.__v
        return ret
      },
    },
  }
)

export default mongoose.model('Category', categorySchema)
