import { api, USE_MOCK_DATA, mockLatency } from './api'
import { mockInventory, INVENTORY_STORAGE_KEY } from '../data/mockInventory'

// In mock mode the live stock lives in InventoryContext (persisted to localStorage).
// The backend will also decrement stock itself after a successful order and
// raise alerts (node-cron).

function readLocalInventory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(INVENTORY_STORAGE_KEY))
    if (Array.isArray(parsed)) return parsed
  } catch {
    /* fall through to seed data */
  }
  return structuredClone(mockInventory)
}

function mapProduct(product) {
  return {
    id: product.slug,
    slug: product.slug,
    name: product.name,
    category: 'Products',
    quantity: product.stockQuantity,
    threshold: product.lowStockThreshold,
    unit: 'pcs',
    isAvailable: product.isAvailable,
  }
}

export const inventoryService = {
  // GET /api/admin/inventory
  async getInventory() {
    if (USE_MOCK_DATA) {
      await mockLatency(350)
      return readLocalInventory()
    }
    return (await api.get('/admin/inventory')).map(mapProduct)
  },
  // PATCH /api/admin/inventory/:id  (edit, set quantity, or add stock)
  async updateItem(id, patch) {
    if (USE_MOCK_DATA) return { id, ...patch, demo: true }
    const updated = await api.patch(`/admin/inventory/${encodeURIComponent(id)}`, {
      ...(patch.quantity !== undefined && { stockQuantity: patch.quantity }),
      ...(patch.threshold !== undefined && { lowStockThreshold: patch.threshold }),
    })
    return {
      id: updated.slug,
      slug: updated.slug,
      name: updated.name,
      category: 'Products',
      quantity: updated.stockQuantity,
      threshold: updated.lowStockThreshold,
      unit: 'pcs',
      isAvailable: updated.isAvailable,
    }
  },
  async getLowStock() {
    if (USE_MOCK_DATA) {
      await mockLatency(250)
      return readLocalInventory().filter((item) => item.quantity <= item.threshold)
    }
    return (await api.get('/admin/inventory/low-stock')).map(mapProduct)
  },
  async getOutOfStock() {
    if (USE_MOCK_DATA) {
      await mockLatency(250)
      return readLocalInventory().filter((item) => item.quantity <= 0)
    }
    return (await api.get('/admin/inventory/out-of-stock')).map(mapProduct)
  },
  // POST /api/admin/inventory
  async addItem(item) {
    if (USE_MOCK_DATA) return { id: `inv-${Date.now()}`, ...item, demo: true }
    return api.post('/admin/inventory', item)
  },
}
