import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { mockInventory, stockStatus, INVENTORY_STORAGE_KEY } from '../data/mockInventory'
import { usePersistedState } from '../hooks/usePersistedState'
import { USE_MOCK_DATA } from '../services/api'
import { inventoryService } from '../services/inventoryService'
import { useAuth } from './AuthContext'

const InventoryContext = createContext(null)

export function InventoryProvider({ children }) {
  const { user, isReady: authReady } = useAuth()
  const [mockItems, setMockItems] = usePersistedState(INVENTORY_STORAGE_KEY, () => structuredClone(mockInventory))
  const [liveItems, setLiveItems] = useState([])
  const [reportedLowStock, setReportedLowStock] = useState([])
  const [reportedOutOfStock, setReportedOutOfStock] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK_DATA)
  const [error, setError] = useState(null)
  const items = USE_MOCK_DATA ? mockItems : liveItems

  const refresh = useCallback(async () => {
    if (USE_MOCK_DATA) return mockItems
    if (!authReady || user?.role !== 'admin') {
      setLiveItems([])
      setLoading(false)
      return []
    }
    setLoading(true)
    setError(null)
    try {
      const [current, lowStock, outOfStock] = await Promise.all([
        inventoryService.getInventory(),
        inventoryService.getLowStock(),
        inventoryService.getOutOfStock(),
      ])
      setLiveItems(current)
      setReportedLowStock(lowStock)
      setReportedOutOfStock(outOfStock)
      return current
    } catch (requestError) {
      setError(requestError.message || 'Could not load inventory.')
      throw requestError
    } finally {
      setLoading(false)
    }
  }, [authReady, user, mockItems])

  useEffect(() => {
    if (USE_MOCK_DATA || !authReady || user?.role !== 'admin') return
    refresh().catch(() => {})
  }, [authReady, user, refresh])

  const availability = useCallback((optionId) => {
    if (!USE_MOCK_DATA) return 'In Stock'
    const item = items.find((entry) => entry.optionId === optionId)
    return item ? stockStatus(item) : 'In Stock'
  }, [items])

  const updateItem = useCallback(async (id, patch) => {
    if (USE_MOCK_DATA) {
      setMockItems((previous) => previous.map((item) => item.id === id
        ? { ...item, ...patch, updatedAt: new Date().toISOString() }
        : item))
      return
    }
    const updated = await inventoryService.updateItem(id, patch)
    setLiveItems((previous) => previous.map((item) => item.id === id ? updated : item))
    setReportedLowStock((previous) => {
      const next = previous.filter((item) => item.id !== id)
      return updated.quantity <= updated.threshold ? [...next, updated] : next
    })
    setReportedOutOfStock((previous) => {
      const next = previous.filter((item) => item.id !== id)
      return updated.quantity === 0 ? [...next, updated] : next
    })
  }, [setMockItems])

  const addStock = useCallback(async (id, amount) => {
    const item = items.find((entry) => entry.id === id)
    if (!item || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return
    await updateItem(id, { quantity: item.quantity + Number(amount) })
  }, [items, updateItem])

  const addItem = useCallback(() => {
    throw new Error('Inventory items must be existing catalog products.')
  }, [])

  const findShortages = useCallback(() => [], [])
  const consumeForOrder = useCallback(() => {}, [])
  const resetInventory = useCallback(() => {
    if (USE_MOCK_DATA) setMockItems(structuredClone(mockInventory))
  }, [setMockItems])

  const lowStockItems = useMemo(
    () => USE_MOCK_DATA ? items.filter((item) => stockStatus(item) !== 'In Stock') : reportedLowStock,
    [items, reportedLowStock]
  )

  const value = useMemo(() => ({
    items,
    loading,
    error,
    lowStockItems,
    outOfStockItems: USE_MOCK_DATA
      ? items.filter((item) => item.quantity === 0)
      : reportedOutOfStock,
    stockStatus,
    availability,
    addStock,
    updateItem,
    addItem,
    findShortages,
    consumeForOrder,
    resetInventory,
    refresh,
  }), [
    items, loading, error, lowStockItems, reportedOutOfStock, availability, addStock, updateItem,
    addItem, findShortages, consumeForOrder, resetInventory, refresh,
  ])

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
}

export function useInventory() {
  const context = useContext(InventoryContext)
  if (!context) throw new Error('useInventory must be used within InventoryProvider')
  return context
}
