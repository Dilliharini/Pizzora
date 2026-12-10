import mongoose from 'mongoose'

// Atomic sequence generator (used for order numbers like PZR-1001).
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
})

const Counter = mongoose.model('Counter', counterSchema)

export async function nextSequence(name, { session } = {}) {
  const doc = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true, session }
  )
  return doc.seq
}

export default Counter
