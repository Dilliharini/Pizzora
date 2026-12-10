// SAMPLE weekly figures for the admin dashboard charts (not derived from orders).
// Later: replaced by GET /api/admin/dashboard.

export const weeklyTrend = [
  { day: 'Mon', orders: 32, revenue: 21400 },
  { day: 'Tue', orders: 28, revenue: 18800 },
  { day: 'Wed', orders: 41, revenue: 27300 },
  { day: 'Thu', orders: 37, revenue: 24600 },
  { day: 'Fri', orders: 58, revenue: 39400 },
  { day: 'Sat', orders: 71, revenue: 48900 },
  { day: 'Sun', orders: 64, revenue: 43200 },
]

export const popularPizzas = [
  { name: 'Pepperoni Feast', orders: 212 },
  { name: 'Fiery Peri Peri', orders: 198 },
  { name: 'Margherita Classic', orders: 184 },
  { name: 'Spicy Paneer', orders: 141 },
  { name: 'Four Cheese Delight', orders: 122 },
]

export const revenueByDay = [
  { name: 'Mon', revenue: 21400 },
  { name: 'Tue', revenue: 18800 },
  { name: 'Wed', revenue: 27300 },
  { name: 'Thu', revenue: 24600 },
  { name: 'Fri', revenue: 39400 },
  { name: 'Sat', revenue: 48900 },
  { name: 'Sun', revenue: 43200 },
]

export const mockWeeklyDashboard = { weeklyTrend, revenueByDay, popularPizzas }
