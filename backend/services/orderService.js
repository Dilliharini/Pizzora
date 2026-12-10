import mongoose from 'mongoose'
import Order, { ORDER_STATUSES, PAYMENT_STATUSES } from '../models/Order.js'
import BuilderOption from '../models/BuilderOption.js'
import Ingredient from '../models/Ingredient.js'
import PaymentAttempt from '../models/PaymentAttempt.js'
import Product from '../models/Product.js'
import { nextSequence } from '../models/Counter.js'
import { totalsFromSubtotal } from '../config/pricing.js'
import ApiError from '../utils/ApiError.js'
import { isString } from '../utils/validators.js'
import { getIngredientAvailability, getIngredientUsage, listBuilderOptionsWithIngredients } from './builderIngredientService.js'
import { adjustQuantityStockPipeline, quantityStockExpression, quantityToUnits, unitsToQuantity } from '../utils/ingredientQuantity.js'
import { parseItems, priceItems } from './pricingService.js'

// Spaces and dashes are allowed anywhere (the checkout form accepts "98765 43210"); then it must be
// 10 digits with an optional +91 / 91 country code.
const PHONE_RE = /^(?:\+?91)?\d{10}$/
const ORDER_ID_RE = /^PZR-\d+$/

// Frontend sends 'cod' / 'razorpay' (or its display labels); anything else is rejected.
function normalizeMethod(value) {
  if (typeof value !== 'string') return null
  if (/^(cod|cash)/i.test(value.trim())) return 'Cash on Delivery'
  if (/^razorpay/i.test(value.trim())) return 'Razorpay'
  return null
}

export const normalizeOrderId = (value) => {
  const id = String(value ?? '').trim().toUpperCase()
  return ORDER_ID_RE.test(id) ? id : null
}

export async function collectIngredientDeductions(lines) {
  const legacyLines = lines.filter((line) => line.custom && !Array.isArray(line.ingredientUsage))
  if (legacyLines.length) {
    const optionRows = await listBuilderOptionsWithIngredients()
    const optionByKey = new Map(optionRows.map(({ option, ingredient }) => [
      `${option.type}:${option.optionId}`,
      { option, ingredient },
    ]))
    for (const line of legacyLines) {
      const { base, sauce, cheese, toppings } = line.custom.ids
      const selected = [
        optionByKey.get(`base:${base}`),
        optionByKey.get(`sauce:${sauce}`),
        optionByKey.get(`cheese:${cheese}`),
        ...toppings.map((id) => optionByKey.get(`topping:${id}`)),
      ]
      if (selected.some((entry) => !entry?.ingredient || !getIngredientAvailability(entry.ingredient).available)) {
        throw ApiError.conflict('One or more ingredients are no longer available for this checkout')
      }
      line.ingredientUsage = selected.map(({ ingredient }) => ({
        ingredientId: String(ingredient._id),
        name: ingredient.name,
        unit: ingredient.unit,
        usagePerPizza: getIngredientUsage(ingredient),
      }))
    }
  }

  const deductions = new Map()
  for (const line of lines) {
    if (!line.custom) continue
    if (!Array.isArray(line.ingredientUsage) || !line.ingredientUsage.length) {
      throw ApiError.conflict('Ingredient usage data is missing. Restart checkout before ordering.')
    }
    for (const usage of line.ingredientUsage) {
      let quantityUnits
      try {
        quantityUnits = quantityToUnits(usage.usagePerPizza) * line.qty
      } catch {
        quantityUnits = 0
      }
      if (!mongoose.isObjectIdOrHexString(usage.ingredientId) || !Number.isSafeInteger(quantityUnits) || quantityUnits <= 0) {
        throw ApiError.conflict('Ingredient usage data is invalid. Restart checkout before ordering.')
      }
      const key = String(usage.ingredientId)
      const current = deductions.get(key)
      if (current) {
        const totalUnits = current.quantityUnits + quantityUnits
        if (!Number.isSafeInteger(totalUnits)) {
          throw ApiError.conflict('Ingredient usage exceeds supported quantity precision')
        }
        current.quantityUnits = totalUnits
        current.quantity = unitsToQuantity(current.quantityUnits)
      }
      else deductions.set(key, {
        ingredientId: usage.ingredientId,
        ingredientName: usage.name,
        unit: usage.unit,
        quantity: unitsToQuantity(quantityUnits),
        quantityUnits,
      })
    }
  }
  return [...deductions.values()]
}

export function getBuilderOptionSelections(lines) {
  const selections = []
  for (const line of lines) {
    if (!line.custom) continue
    const { base, sauce, cheese, toppings } = line.custom.ids
    const optionIds = [
      { type: 'base', optionId: base },
      { type: 'sauce', optionId: sauce },
      { type: 'cheese', optionId: cheese },
      ...toppings.map((optionId) => ({ type: 'topping', optionId })),
    ]
    if (!Array.isArray(line.ingredientUsage) || line.ingredientUsage.length !== optionIds.length) {
      throw ApiError.conflict('Ingredient usage data is missing. Restart checkout before ordering.')
    }
    optionIds.forEach((selection, index) => {
      selections.push({
        ...selection,
        ingredientId: String(line.ingredientUsage[index].ingredientId),
        ingredientName: line.ingredientUsage[index].name,
      })
    })
  }
  return selections
}

export function validateBuilderOptionSelections(lines, options) {
  const selections = getBuilderOptionSelections(lines)
  const optionByKey = new Map(options.map((option) => [`${option.type}:${option.optionId}`, option]))
  for (const selection of selections) {
    const option = optionByKey.get(`${selection.type}:${selection.optionId}`)
    const optionIngredientId = option?.ingredient ? String(option.ingredient) : null
    if (
      !option?.isActive ||
      (optionIngredientId && optionIngredientId !== selection.ingredientId) ||
      (!optionIngredientId && option.name.toLowerCase() !== selection.ingredientName.toLowerCase())
    ) {
      throw ApiError.conflict(`Builder option "${selection.optionId}" is no longer available`)
    }
  }
}

// Prices and validates an order entirely on the server. Payment attempts persist this quote
// so the amount shown to the provider and the eventual order stay identical.
export async function quoteOrder({ body = {}, user = null, paymentMethod: methodOverride } = {}) {
  const errors = []
  const customer = body.customer ?? user?.name
  if (!isString(customer, { min: 2, max: 80 })) errors.push({ field: 'customer', message: 'Name must be 2-80 characters' })
  if (typeof body.phone !== 'string' || !PHONE_RE.test(body.phone.replace(/[\s-]/g, ''))) {
    errors.push({ field: 'phone', message: 'Enter a valid 10-digit phone number' })
  }
  if (!isString(body.address, { min: 6, max: 300 })) errors.push({ field: 'address', message: 'Address must be 6-300 characters' })
  const paymentMethod = normalizeMethod(methodOverride ?? body.paymentMethod)
  if (!paymentMethod) errors.push({ field: 'paymentMethod', message: 'paymentMethod must be "cod" or "razorpay"' })

  let items = []
  try {
    items = parseItems(body.items)
  } catch (err) {
    if (!(err instanceof ApiError)) throw err
    errors.push(...err.details)
  }
  if (errors.length) throw ApiError.badRequest('Validation failed', errors)

  const { lines, subtotal } = await priceItems(items)
  const totals = totalsFromSubtotal(subtotal)
  return {
    customer: customer.trim(),
    phone: body.phone.trim(),
    address: body.address.trim(),
    paymentMethod,
    lines,
    totals,
  }
}

export async function createOrderFromQuote({ quote, user = null, paymentStatus = 'Pending', razorpayOrderId, razorpayPaymentId, paymentAttemptId, verificationToken }) {
  const ingredientDeductions = await collectIngredientDeductions(quote.lines)
  const builderOptionSelections = getBuilderOptionSelections(quote.lines)
  const session = await mongoose.startSession()
  let created

  try {
    await session.withTransaction(async () => {
      for (const line of quote.lines) {
        if (line.type !== 'product') continue
        const updated = await Product.findOneAndUpdate(
          { slug: line.id, isAvailable: true, stockQuantity: { $gte: line.qty } },
          { $inc: { stockQuantity: -line.qty } },
          { returnDocument: 'after', session }
        )
        if (!updated) {
          const current = await Product.findOne({ slug: line.id }).session(session)
          if (!current || !current.isAvailable) {
            throw ApiError.conflict(`Product "${line.name}" is no longer available`)
          }
          throw ApiError.conflict(
            `Insufficient stock for "${line.name}" (available: ${current.stockQuantity}, requested: ${line.qty})`
          )
        }
      }

      for (const deduction of ingredientDeductions) {
        const updated = await Ingredient.findOneAndUpdate(
          {
            _id: deduction.ingredientId,
            isActive: true,
            $expr: { $gte: [quantityStockExpression('currentStock'), deduction.quantityUnits] },
          },
          adjustQuantityStockPipeline('currentStock', -deduction.quantityUnits),
          { returnDocument: 'after', session }
        )
        if (!updated) {
          const current = await Ingredient.findById(deduction.ingredientId).session(session)
          if (!current || !current.isActive) {
            throw ApiError.conflict(`Ingredient "${deduction.ingredientName}" is no longer available`)
          }
          throw ApiError.conflict(
            `Insufficient stock for "${deduction.ingredientName}" (available: ${current.currentStock} ${deduction.unit}, requested: ${deduction.quantity} ${deduction.unit})`
          )
        }
      }

      if (builderOptionSelections.length) {
        const options = await BuilderOption.find({
          $or: builderOptionSelections.map(({ type, optionId }) => ({ type, optionId })),
        })
          .select('type optionId ingredient name isActive')
          .session(session)
        validateBuilderOptionSelections(quote.lines, options)
      }

      const number = 1000 + (await nextSequence('order', { session }))
      const now = new Date()
      const [order] = await Order.create(
        [
          {
            orderId: `PZR-${number}`,
            user: user?._id ?? null,
            customer: quote.customer,
            phone: quote.phone,
            address: quote.address,
            items: quote.lines.map((line) => ({
              product: line.type === 'product' ? line.id : null,
              name: line.name,
              qty: line.qty,
              price: line.price,
              ...(line.custom ? { custom: line.custom } : {}),
            })),
            subtotal: quote.totals.subtotal,
            deliveryFee: quote.totals.delivery,
            tax: quote.totals.tax,
            amount: quote.totals.total,
            paymentMethod: quote.paymentMethod,
            paymentStatus,
            ...(razorpayOrderId ? { razorpayOrderId } : {}),
            ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
            status: 'Order Received',
            inventoryStatus: 'deducted',
            stockDeductedAt: now,
            ingredientDeductions,
            history: [{ status: 'Order Received', at: now }],
          },
        ],
        { session }
      )
      if (paymentAttemptId) {
        const attemptUpdate = await PaymentAttempt.updateOne(
          {
            _id: paymentAttemptId,
            status: 'verifying',
            verificationPaymentId: razorpayPaymentId,
            verificationToken,
          },
          {
            $set: {
              status: 'paid',
              razorpayPaymentId,
              orderId: order.orderId,
              verificationToken: null,
              verificationStartedAt: null,
            },
          },
          { session }
        )
        if (attemptUpdate.matchedCount !== 1) {
          throw ApiError.conflict('Payment verification state changed before order creation completed')
        }
      }
      created = order
    })
    return created
  } finally {
    await session.endSession()
  }
}

// COD retains the existing flow: server pricing, atomic inventory deduction, then Pending payment.
export async function createOrder({ body = {}, user = null }) {
  const quote = await quoteOrder({ body, user })
  if (quote.paymentMethod !== 'Cash on Delivery') {
    throw ApiError.badRequest('Razorpay orders must be created through the verified payment flow')
  }
  return createOrderFromQuote({ quote, user })
}

// Moves an order forward through the kitchen stages. Never backwards; may skip ahead.
export async function advanceOrderStatus(orderId, status) {
  if (status === 'Cancelled') {
    throw ApiError.badRequest('Use the cancellation action to cancel an order')
  }
  if (!ORDER_STATUSES.includes(status)) {
    throw ApiError.badRequest(`status must be one of: ${ORDER_STATUSES.join(', ')}`)
  }
  const order = await Order.findOne({ orderId })
  if (!order) throw ApiError.notFound('Order not found')

  const from = ORDER_STATUSES.indexOf(order.status)
  if (from < 0) throw ApiError.conflict('A cancelled order cannot be advanced')
  const to = ORDER_STATUSES.indexOf(status)
  if (to === from) throw ApiError.badRequest(`Order is already "${status}"`)
  if (to < from) throw ApiError.badRequest(`An order cannot move back from "${order.status}" to "${status}"`)

  const set = { status }
  // Cash on Delivery is collected when the order arrives.
  if (status === 'Delivered' && order.paymentMethod === 'Cash on Delivery' && order.paymentStatus === 'Pending') {
    set.paymentStatus = 'Paid'
  }
  // The filter on the current status makes concurrent updates safe: only one wins.
  const updated = await Order.findOneAndUpdate(
    { orderId, status: order.status },
    { $set: set, $push: { history: { status, at: new Date() } } },
    { returnDocument: 'after' }
  )
  if (!updated) throw ApiError.conflict('This order was just updated by someone else. Reload and try again.')
  return updated
}

export async function cancelOrder(orderId) {
  const session = await mongoose.startSession()
  let cancelled
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ orderId }).session(session)
      if (!order) throw ApiError.notFound('Order not found')
      if (order.status !== 'Order Received') {
        throw ApiError.conflict('Only orders that have not entered the kitchen can be cancelled')
      }
      if (order.inventoryStatus !== 'deducted') {
        throw ApiError.conflict('Order inventory has already been restored or was not deducted')
      }

      const updated = await Order.findOneAndUpdate(
        { orderId, status: 'Order Received', inventoryStatus: 'deducted' },
        {
          $set: { status: 'Cancelled', inventoryStatus: 'restored', stockRestoredAt: new Date() },
          $push: { history: { status: 'Cancelled', at: new Date() } },
        },
        { returnDocument: 'after', session }
      )
      if (!updated) throw ApiError.conflict('This order was just updated. Reload and try again.')

      for (const item of order.items) {
        if (!item.product) continue
        const restored = await Product.updateOne(
          { slug: item.product },
          { $inc: { stockQuantity: item.qty } },
          { session }
        )
        if (!restored.matchedCount) {
          throw ApiError.conflict(`Cannot restore stock because product "${item.product}" no longer exists`)
        }
      }
      for (const deduction of order.ingredientDeductions ?? []) {
        const quantityUnits = Number.isSafeInteger(deduction.quantityUnits)
          ? deduction.quantityUnits
          : quantityToUnits(deduction.quantity)
        const restored = await Ingredient.updateOne(
          { _id: deduction.ingredientId },
          adjustQuantityStockPipeline('currentStock', quantityUnits),
          { session }
        )
        if (!restored.matchedCount) {
          throw ApiError.conflict(`Cannot restore stock because ingredient "${deduction.ingredientName}" no longer exists`)
        }
      }
      cancelled = updated
    })
    return cancelled
  } finally {
    await session.endSession()
  }
}

const PAYMENT_TRANSITIONS = {
  Pending: ['Paid', 'Failed'],
  Failed: ['Paid'],
  Paid: ['Refunded'],
  Refunded: [],
}

// Manual payment bookkeeping for admins (e.g. confirming a COD collection or a refund).
export async function changePaymentStatus(orderId, paymentStatus) {
  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    throw ApiError.badRequest(`paymentStatus must be one of: ${PAYMENT_STATUSES.join(', ')}`)
  }
  const order = await Order.findOne({ orderId })
  if (!order) throw ApiError.notFound('Order not found')
  if (order.status === 'Cancelled') throw ApiError.conflict('Payment cannot be changed for a cancelled order')
  if (!PAYMENT_TRANSITIONS[order.paymentStatus].includes(paymentStatus)) {
    throw ApiError.badRequest(`Payment cannot change from "${order.paymentStatus}" to "${paymentStatus}"`)
  }
  const updated = await Order.findOneAndUpdate(
    { orderId, paymentStatus: order.paymentStatus },
    { $set: { paymentStatus } },
    { returnDocument: 'after' }
  )
  if (!updated) throw ApiError.conflict('This order was just updated by someone else. Reload and try again.')
  return updated
}
