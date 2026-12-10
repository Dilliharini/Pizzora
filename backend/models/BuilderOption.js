import mongoose from 'mongoose'

export const OPTION_TYPES = ['base', 'sauce', 'cheese', 'topping']

// Ingredient choices for the custom pizza builder (bases, sauces, cheeses, toppings).
// `optionId` is the same id the inventory items will reference later.
const builderOptionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: OPTION_TYPES, required: true },
    optionId: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    ingredient: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', default: null },
    price: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
)

builderOptionSchema.index({ type: 1, optionId: 1 }, { unique: true })

export default mongoose.model('BuilderOption', builderOptionSchema)
