// Sample orders for the demo. Seeds the order store on first load.
// Later: replaced by GET /api/admin/orders.

export const ORDERS_STORAGE_KEY = 'pizzora_orders_v1'

export const ORDER_STATUSES = ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered']

export const mockOrders = [
  { id: 'PZR-1041', customer: 'Aarav Mehta', phone: '+91 98200 11223', address: '14B Palm Grove, Bandra West, Mumbai', date: '2026-11-26', time: '19:42', amount: 1127, paymentStatus: 'Paid', paymentMethod: 'Razorpay (Demo)', status: 'Delivered', items: [{ name: 'Fiery Peri Peri', qty: 1, price: 599 }, { name: 'Margherita Classic', qty: 1, price: 349 }] },
  { id: 'PZR-1042', customer: 'Priya Nair', phone: '+91 90045 55221', address: '7 Indira Nagar, Bengaluru', date: '2026-11-26', time: '20:05', amount: 748, paymentStatus: 'Paid', paymentMethod: 'Razorpay (Demo)', status: 'Sent to Delivery', items: [{ name: 'Four Cheese Delight', qty: 1, price: 649 }] },
  { id: 'PZR-1043', customer: 'Rohan Iyer', phone: '+91 98730 44110', address: '22 Hauz Khas Village, New Delhi', date: '2026-11-26', time: '20:31', amount: 1358, paymentStatus: 'Pending', paymentMethod: 'Cash on Delivery', status: 'In Kitchen', items: [{ name: 'Pepperoni Feast', qty: 1, price: 679 }, { name: 'Garden Fresh', qty: 1, price: 399 }] },
  { id: 'PZR-1044', customer: 'Sara Fernandes', phone: '+91 99872 20094', address: '3 Miramar Circle, Panaji', date: '2026-11-26', time: '21:02', amount: 549, paymentStatus: 'Paid', paymentMethod: 'Razorpay (Demo)', status: 'In Kitchen', items: [{ name: 'Spicy Paneer', qty: 1, price: 549 }] },
  { id: 'PZR-1045', customer: 'Karan Kapoor', phone: '+91 98111 77332', address: '9 Koregaon Park, Pune', date: '2026-11-26', time: '21:18', amount: 978, paymentStatus: 'Paid', paymentMethod: 'Razorpay (Demo)', status: 'Order Received', items: [{ name: 'Custom: Hand Tossed / Pesto / 3 toppings', qty: 1, price: 629 }, { name: 'Margherita Classic', qty: 1, price: 349 }] },
  { id: 'PZR-1046', customer: 'Meera Shah', phone: '+91 90223 30188', address: '51 Sector 18, Noida', date: '2026-11-25', time: '19:55', amount: 679, paymentStatus: 'Refunded', paymentMethod: 'Razorpay (Demo)', status: 'Delivered', items: [{ name: 'Pepperoni Feast', qty: 1, price: 679 }] },
  { id: 'PZR-1047', customer: 'Dev Malhotra', phone: '+91 98220 66210', address: '18 Anna Nagar, Chennai', date: '2026-11-25', time: '20:44', amount: 877, paymentStatus: 'Paid', paymentMethod: 'Cash on Delivery', status: 'Delivered', items: [{ name: 'Farmhouse Supreme', qty: 1, price: 529 }] },
]
