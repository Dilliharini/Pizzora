import { api, USE_MOCK_DATA, mockLatency } from './api'
import { pizzas, pizzaBuilderOptions, CUSTOM_BASE_PRICE } from '../data/products'

// GET /api/products · GET /api/products/:id
export const productService = {
  async getAdminProducts() {
    return api.get('/products?includeUnavailable=true')
  },
  async getCategories() {
    return api.get('/categories?includeInactive=true')
  },
  async createProduct(product) {
    return api.post('/products', product)
  },
  async updateProduct(id, product) {
    return api.patch(`/products/${encodeURIComponent(id)}`, product)
  },
  async deactivateProduct(id) {
    return api.delete(`/products/${encodeURIComponent(id)}`)
  },
  async getProducts() {
    if (USE_MOCK_DATA) {
      await mockLatency(500)
      return structuredClone(pizzas)
    }
    return api.get('/products')
  },
  async getProduct(id) {
    if (USE_MOCK_DATA) {
      await mockLatency(250)
      const p = pizzas.find((x) => x.id === id)
      if (!p) throw new Error('Pizza not found')
      return { ...p }
    }
    return api.get(`/products/${encodeURIComponent(id)}`)
  },
  async getBuilderOptions() {
    if (USE_MOCK_DATA) return structuredClone(pizzaBuilderOptions)
    return api.get('/products/builder-options')
  },
  // Pure helper used for the live price in the builder. The backend must
  // re-calculate the price itself when an order is placed.
  calculateCustomPrice({ base, sauce, cheese, toppings }) {
    if (!base || !sauce || !cheese) return CUSTOM_BASE_PRICE
    const toppingSum = (toppings || []).reduce((s, t) => s + t.price, 0)
    return CUSTOM_BASE_PRICE + base.price + sauce.price + cheese.price + toppingSum
  },
}
