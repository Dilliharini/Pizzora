import '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import Product from '../models/Product.js'

try {
  await connectDB()
  const [stock, thresholds] = await Promise.all([
    Product.updateMany(
      { stockQuantity: { $exists: false } },
      { $set: { stockQuantity: 0 } }
    ),
    Product.updateMany(
      { lowStockThreshold: { $exists: false } },
      { $set: { lowStockThreshold: 5 } }
    ),
  ])
  console.log(`Inventory initialized for ${stock.modifiedCount} products; thresholds initialized for ${thresholds.modifiedCount} products.`)
} finally {
  if (Product.db.readyState) await disconnectDB()
}
