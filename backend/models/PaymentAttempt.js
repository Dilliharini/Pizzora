import mongoose from 'mongoose'

const paymentAttemptSchema = new mongoose.Schema(
  {
    idempotencyKey: { type: String, required: true, unique: true },
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    cancellationTokenHash: { type: String, required: true },
    verificationPaymentId: { type: String, default: null },
    verificationToken: { type: String, default: null },
    verificationStartedAt: { type: Date, default: null },
    refundAmountPaise: { type: Number, min: 1, default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    quote: { type: mongoose.Schema.Types.Mixed, required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['creating', 'pending', 'verifying', 'refunding', 'paid', 'failed', 'refunded', 'expired'],
      default: 'creating',
      index: true,
    },
    orderId: { type: String, default: null },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
)

export default mongoose.model('PaymentAttempt', paymentAttemptSchema)
