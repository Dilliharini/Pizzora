import mongoose from 'mongoose'

export const INGREDIENT_CATEGORIES = ['Pizza Base', 'Sauce', 'Cheese', 'Vegetables']
export const DEFAULT_INGREDIENT_USAGE = {
  'Pizza Base': 1,
  Sauce: 30,
  Cheese: 80,
  Vegetables: 25,
}

const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    category: { type: String, required: true, enum: INGREDIENT_CATEGORIES },
    unit: { type: String, required: true, trim: true, lowercase: true, maxlength: 20 },
    currentStock: { type: Number, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 0 },
    usagePerPizza: { type: Number, min: 0.000001, default: DEFAULT_INGREDIENT_USAGE['Pizza Base'] },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id)
        delete ret._id
        delete ret.__v
        return ret
      },
    },
  }
)

ingredientSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })

export default mongoose.model('Ingredient', ingredientSchema)