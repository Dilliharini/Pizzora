// Server-side source of truth for pricing rules (mirrors src/utils/format.js in the frontend).
// Orders are always re-priced here from database prices, never from client-sent amounts.
export const CUSTOM_BASE_PRICE = 249
export const DELIVERY_FEE = 49
export const TAX_RATE = 0.05
// Orders with a subtotal ABOVE this amount get free delivery.
export const FREE_DELIVERY_THRESHOLD = 899

export const totalsFromSubtotal = (subtotal) => {
  const delivery = subtotal > 0 && subtotal <= FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0
  const tax = Math.round(subtotal * TAX_RATE)
  return { subtotal, delivery, tax, total: subtotal + delivery + tax }
}
