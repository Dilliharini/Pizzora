import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { mockOrders, ORDER_STATUSES, ORDERS_STORAGE_KEY } from '../data/mockOrders'
import { usePersistedState } from '../hooks/usePersistedState'
import { USE_MOCK_DATA } from '../services/api'
import { orderService } from '../services/orderService'
import { useAuth } from './AuthContext'

const OrderContext = createContext(null)
const STORAGE_KEY = ORDERS_STORAGE_KEY
const orderTime = (order) => new Date(order.createdAt || `${order.date}T${order.time || '00:00'}:00`).getTime()
const seed = () => structuredClone(mockOrders)
  .map((order) => ({ ...order, source: 'seed' }))
  .sort((a, b) => orderTime(b) - orderTime(a))

function applyStatus(order, status) {
  if (order.status === status) return order
  const updated = {
    ...order,
    status,
    history: [...(order.history || []), { status, at: new Date().toISOString() }],
  }
  if (status === 'Delivered' && order.paymentStatus === 'Pending') updated.paymentStatus = 'Paid'
  return updated
}

export function OrderProvider({ children }) {
  const { user, isReady: authReady } = useAuth()
  const [mockStored, setMockStored] = usePersistedState(STORAGE_KEY, seed)
  const [liveOrders, setLiveOrders] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK_DATA)
  const [error, setError] = useState(null)
  const orders = USE_MOCK_DATA ? mockStored : liveOrders
  const ordersRef = useRef(orders)
  ordersRef.current = orders

  const refreshOrders = useCallback(async () => {
    if (USE_MOCK_DATA) return mockStored
    if (!authReady || !user) {
      setLiveOrders([])
      setLoading(false)
      return []
    }
    setLoading(true)
    setError(null)
    try {
      const current = user.role === 'admin'
        ? await orderService.getAdminOrders()
        : await orderService.getMyOrders()
      setLiveOrders(current)
      return current
    } catch (requestError) {
      setError(requestError.message || 'Could not load orders.')
      throw requestError
    } finally {
      setLoading(false)
    }
  }, [authReady, user, mockStored])

  useEffect(() => {
    if (USE_MOCK_DATA || !authReady) return
    refreshOrders().catch(() => {})
  }, [authReady, refreshOrders])

  const createOrder = useCallback(async (draft) => {
    if (!USE_MOCK_DATA) {
      const created = await orderService.createOrder(draft)
      setLiveOrders((previous) => [created, ...previous.filter((order) => order.id !== created.id)])
      return created
    }
    const maxNum = ordersRef.current.reduce((max, order) => {
      const number = parseInt(String(order.id).replace(/\D/g, ''), 10)
      return Number.isFinite(number) ? Math.max(max, number) : max
    }, 1000)
    const now = new Date().toISOString()
    const order = {
      etaMinutes: 35,
      source: 'customer',
      ...draft,
      id: `PZR-${maxNum + 1}`,
      status: 'Order Received',
      createdAt: now,
      history: [{ status: 'Order Received', at: now }],
      demo: true,
    }
    setMockStored((previous) => [order, ...previous])
    return order
  }, [setMockStored])

  const recordOrder = useCallback((order) => {
    if (USE_MOCK_DATA || !order?.id) return
    setLiveOrders((previous) => [order, ...previous.filter((existing) => existing.id !== order.id)])
  }, [])

  const updateStatus = useCallback(async (id, status) => {
    if (!USE_MOCK_DATA) {
      const updated = await orderService.updateOrderStatus(id, status)
      setLiveOrders((previous) => previous.map((order) => order.id === id ? updated : order))
      return updated
    }
    if (!ORDER_STATUSES.includes(status)) return null
    setMockStored((previous) => previous.map((order) => order.id === id ? applyStatus(order, status) : order))
    return null
  }, [setMockStored])

  const cancelOrder = useCallback(async (id) => {
    if (USE_MOCK_DATA) {
      setMockStored((previous) => previous.map((order) => order.id === id ? applyStatus(order, 'Cancelled') : order))
      return null
    }
    const updated = await orderService.cancelOrder(id)
    setLiveOrders((previous) => previous.map((order) => order.id === id ? updated : order))
    return updated
  }, [setMockStored])

  const advanceStage = useCallback(async (id) => {
    if (USE_MOCK_DATA) {
      setMockStored((previous) => previous.map((order) => {
        if (order.id !== id) return order
        const index = ORDER_STATUSES.indexOf(order.status)
        return index >= 0 && index < ORDER_STATUSES.length - 1
          ? applyStatus(order, ORDER_STATUSES[index + 1])
          : order
      }))
      return
    }
  }, [setMockStored])

  const getOrder = useCallback((id) => {
    if (!id) return null
    const key = String(id).trim().toUpperCase()
    return orders.find((order) => order.id.toUpperCase() === key) || null
  }, [orders])

  const resetOrders = useCallback(() => setMockStored(seed()), [setMockStored])
  const value = useMemo(
    () => ({
      orders,
      loading,
      error,
      stages: ORDER_STATUSES,
      createOrder,
      recordOrder,
      updateStatus,
      cancelOrder,
      advanceStage,
      getOrder,
      refreshOrders,
      resetOrders,
    }),
    [orders, loading, error, createOrder, recordOrder, updateStatus, cancelOrder, advanceStage, getOrder, refreshOrders, resetOrders]
  )

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>
}

export function useOrders() {
  const context = useContext(OrderContext)
  if (!context) throw new Error('useOrders must be used within OrderProvider')
  return context
}
