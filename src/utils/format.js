export const formatINR = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN')}`

export const DELIVERY_FEE = 49
export const TAX_RATE = 0.05
// Orders with a subtotal ABOVE this amount get free delivery.
export const FREE_DELIVERY_THRESHOLD = 899

// Price breakdown from a subtotal. Used by cart, checkout and orderService so
// every screen agrees. A real backend will return these totals later.
export const totalsFromSubtotal = (subtotal) => {
  const delivery =
    subtotal > 0 && subtotal <= FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0
  const tax = Math.round(subtotal * TAX_RATE)
  return { subtotal, delivery, tax, total: subtotal + delivery + tax }
}

export const cartTotals = (items = []) =>
  totalsFromSubtotal(items.reduce((s, i) => s + i.price * i.qty, 0))

// How much more to add to unlock free delivery (0 once unlocked or cart empty).
export const amountToFreeDelivery = (subtotal) =>
  subtotal > 0 && subtotal <= FREE_DELIVERY_THRESHOLD
    ? FREE_DELIVERY_THRESHOLD + 1 - subtotal
    : 0

// "5 min ago" style label. Accepts an ISO string, a Date or a timestamp.
export const timeAgo = (value) => {
  const t = new Date(value).getTime()
  if (!Number.isFinite(t)) return ''
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (sec < 60) return 'Just now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} min ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} hr${hr > 1 ? 's' : ''} ago`
  const day = Math.floor(hr / 24)
  return `${day} day${day > 1 ? 's' : ''} ago`
}
