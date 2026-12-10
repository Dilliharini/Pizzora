import { api } from './api'

const basePath = '/admin/ingredients'

export const ingredientService = {
  getAll: () => api.get(basePath),
  getLowStock: () => api.get(`${basePath}/low-stock`),
  getOutOfStock: () => api.get(`${basePath}/out-of-stock`),
  create: (ingredient) => api.post(basePath, ingredient),
  update: (id, patch) => api.patch(`${basePath}/${encodeURIComponent(id)}`, patch),
  updateStock: (id, currentStock) => api.patch(`${basePath}/${encodeURIComponent(id)}/stock`, { currentStock }),
  updateThreshold: (id, lowStockThreshold) => api.patch(`${basePath}/${encodeURIComponent(id)}/threshold`, { lowStockThreshold }),
}