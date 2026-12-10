import mongoose from 'mongoose'
import env from '../config/env.js'
import { dateParts } from '../utils/dateParts.js'

export const ORDER_STATUSES = ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered', 'Cancelled']
export const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded']
export const PAYMENT_METHODS = ['Cash on Delivery', 'Razorpay']

const customSchema = new mongoose.Schema(
  {
    base: String,
    sauce: String,
    cheese: String,
    toppings: [String],
    ids: {
      base: String,
      sauce: String,
      cheese: String,
      toppings: [String],
    },
  },
  { _id: false }
)

const itemSchema = new mongoose.Schema(
  {
    product: { type: String, default: null }, // product slug (null for custom pizzas)
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 }, // unit price at the time of the order
    custom: { type: customSchema, default: undefined },
  },
  { _id: false }
)

const historySchema = new mongoose.Schema(
  { status: { type: String, enum: ORDER_STATUSES, required: true }, at: { type: Date, required: true } },
  { _id: false }
)

const ingredientDeductionSchema = new mongoose.Schema(
  {
    ingredientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
    ingredientName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    quantityUnits: { type: Number, min: 0 },
    unit: { type: String, required: true },
  },
  { _id: false }
)

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true }, // PZR-1001
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true }, // null = guest
    customer: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 }, // grand total
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'Pending' },
    razorpayOrderId: { type: String, default: undefined },
    razorpayPaymentId: { type: String, default: undefined },
    status: { type: String, enum: ORDER_STATUSES, default: 'Order Received', index: true },
    inventoryStatus: { type: String, enum: ['not-deducted', 'deducted', 'restored'], default: 'not-deducted' },
    stockDeductedAt: { type: Date, default: null },
    stockRestoredAt: { type: Date, default: null },
    ingredientDeductions: { type: [ingredientDeductionSchema], default: [] },
    history: { type: [historySchema], default: [] },
    etaMinutes: { type: Number, default: 35 },
  },
  {
    timestamps: true,
    toJSON: {
      // Same shape as the frontend's order objects (id, customer, phone, address, date, time,
      // amount, paymentStatus, paymentMethod, status, items, history, etaMinutes, source).
      transform(_doc, ret) {
        const { date, time } = dateParts(ret.createdAt, env.businessTimezone)
        ret.id = ret.orderId
        ret.date = date
        ret.time = time
        ret.source = 'customer'
        delete ret._id
        delete ret.__v
        delete ret.orderId
        delete ret.user
        delete ret.inventoryStatus
        delete ret.stockDeductedAt
        delete ret.stockRestoredAt
        delete ret.ingredientDeductions
        delete ret.razorpayOrderId
        delete ret.razorpayPaymentId
        return ret
      },
    },
  }
)

orderSchema.index({ createdAt: -1 })
orderSchema.index({ razorpayOrderId: 1 }, { unique: true, sparse: true })
orderSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true })

// Orders are looked up by a guessable sequential id, so anyone who is not the owner or an
// admin only gets this reduced view: no name, no phone, and only the city/pincode part of
// the address. Enough to power the tracking screen, nothing to harvest.
orderSchema.methods.toPublicView = function () {
  const full = this.toJSON()
  const lastComma = full.address.lastIndexOf(',')
  const maskedAddress = lastComma >= 0 ? `••••${full.address.slice(lastComma)}` : 'Delivery address on file'
  return {
    id: full.id,
    status: full.status,
    history: full.history,
    etaMinutes: full.etaMinutes,
    createdAt: full.createdAt,
    date: full.date,
    time: full.time,
    items: full.items,
    subtotal: full.subtotal,
    deliveryFee: full.deliveryFee,
    tax: full.tax,
    amount: full.amount,
    paymentMethod: full.paymentMethod,
    paymentStatus: full.paymentStatus,
    address: maskedAddress,
    source: 'customer',
  }
}

export default mongoose.model('Order', orderSchema)
