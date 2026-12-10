import mongoose from 'mongoose'

// One saved cart per logged-in user. Only *selections* are stored (product slug or custom
// option ids + quantity), never prices; prices are looked up fresh on every read.
const cartItemSchema = new mongoose.Schema(
  {
    productId: { type: String },
    custom: {
      ids: {
        base: String,
        sauce: String,
        cheese: String,
        toppings: [String],
      },
    },
    qty: { type: Number, required: true, min: 1, max: 20 },
  },
  { _id: false }
)

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true }
)

export default mongoose.model('Cart', cartSchema)
