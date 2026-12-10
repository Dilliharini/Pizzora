import Order from '../models/Order.js'
import env from '../config/env.js'
import { dateParts, weekdayLabel } from '../utils/dateParts.js'

// Real numbers for GET /api/admin/dashboard, in the same shape as the frontend's sample data:
// { totals, weeklyTrend: [{ day, orders, revenue }], revenueByDay: [{ name, revenue }],
//   popularPizzas: [{ name, orders }] }
// Revenue counts only orders whose payment is "Paid".
export async function getDashboard() {
  const tz = env.businessTimezone
  const DAY = 24 * 60 * 60 * 1000
  const now = Date.now()

  // The last 7 calendar days in the business time zone, oldest first.
  const days = Array.from({ length: 7 }, (_, i) => {
    const at = now - (6 - i) * DAY
    return { key: dateParts(at, tz).date, label: weekdayLabel(at, tz) }
  })

  const [totalsAgg, activeOrders, perDay, popular] = await Promise.all([
    Order.aggregate([
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$amount', 0] } },
        },
      },
    ]),
    Order.countDocuments({ status: { $nin: ['Delivered', 'Cancelled'] } }),
    Order.aggregate([
      { $match: { createdAt: { $gte: new Date(now - 9 * DAY) } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } },
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$amount', 0] } },
        },
      },
    ]),
    Order.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      { $unwind: '$items' },
      { $match: { 'items.product': { $ne: null } } },
      { $group: { _id: '$items.name', orders: { $sum: '$items.qty' } } },
      { $sort: { orders: -1, _id: 1 } },
      { $limit: 5 },
    ]),
  ])

  const byDay = new Map(perDay.map((d) => [d._id, d]))
  const weeklyTrend = days.map(({ key, label }) => ({
    day: label,
    orders: byDay.get(key)?.orders ?? 0,
    revenue: byDay.get(key)?.revenue ?? 0,
  }))

  return {
    totals: { orders: totalsAgg[0]?.orders ?? 0, revenue: totalsAgg[0]?.revenue ?? 0, activeOrders },
    weeklyTrend,
    revenueByDay: weeklyTrend.map((d) => ({ name: d.day, revenue: d.revenue })),
    popularPizzas: popular.map((p) => ({ name: p._id, orders: p.orders })),
  }
}
