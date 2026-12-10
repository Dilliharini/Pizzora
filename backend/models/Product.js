import mongoose from 'mongoose'
import { SLUG_RE } from '../utils/slugify.js'

const productSchema = new mongoose.Schema(
  {
    // The slug doubles as the public id (the frontend uses ids like "margherita-classic").
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: SLUG_RE },
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 100 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 500 },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'], max: 100000 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviews: { type: Number, default: 0, min: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    veg: { type: Boolean, required: [true, 'veg (true/false) is required'] },
    tags: { type: [{ type: String, trim: true, maxlength: 30 }], default: [] },
    image: { type: String, trim: true, maxlength: 500, default: '' },
    isAvailable: { type: Boolean, default: true, index: true },
    stockQuantity: { type: Number, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    sortOrder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      // Output matches the shape the React frontend already consumes:
      // { id, name, description, price, rating, reviews, category: 'Vegetarian', veg, tags, image }
      transform(_doc, ret) {
        ret.id = ret.slug
        if (ret.category && typeof ret.category === 'object' && 'name' in ret.category) {
          ret.category = ret.category.name
        }
        delete ret._id
        delete ret.__v
        delete ret.slug
        delete ret.sortOrder
        delete ret.stockQuantity
        delete ret.lowStockThreshold
        return ret
      },
    },
  }
)

export default mongoose.model('Product', productSchema)
