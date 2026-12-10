import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'react-hot-toast'
import { USE_MOCK_DATA } from '../services/api'
import { cartService, fromCartView } from '../services/cartService'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)
const MOCK_STORAGE_KEY = 'pizzora_cart_v1'
const LIVE_GUEST_STORAGE_KEY = 'pizzora_live_guest_cart_v1'

function readStorage(key) {
  try {
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function sameCart(left, right) {
  return left.length === right.length && left.every((item, index) => {
    const other = right[index]
    return item.id === other.id && item.qty === other.qty && item.price === other.price &&
      item.name === other.name && JSON.stringify(item.custom) === JSON.stringify(other.custom)
  })
}

export function CartProvider({ children }) {
  const { user, isReady: authReady } = useAuth()
  const [items, setItems] = useState(() => readStorage(USE_MOCK_DATA ? MOCK_STORAGE_KEY : LIVE_GUEST_STORAGE_KEY))
  const [loading, setLoading] = useState(!USE_MOCK_DATA)
  const [error, setError] = useState(null)
  const [remoteReady, setRemoteReady] = useState(USE_MOCK_DATA)
  const [refreshKey, setRefreshKey] = useState(0)
  const requestId = useRef(0)

  useEffect(() => {
    if (USE_MOCK_DATA || !authReady) return
    let active = true
    setLoading(true)
    setError(null)
    setRemoteReady(false)

    const hydrate = async () => {
      try {
        if (!user) {
          if (active) setItems(readStorage(LIVE_GUEST_STORAGE_KEY))
          return
        }
        const saved = await cartService.getSavedCart()
        if (!active) return
        if (saved.items?.length) {
          setItems(fromCartView(saved))
        } else {
          const guestItems = readStorage(LIVE_GUEST_STORAGE_KEY)
          if (guestItems.length) {
            const migrated = await cartService.saveCart(guestItems)
            if (active) setItems(fromCartView(migrated))
          } else {
            setItems([])
          }
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.message || 'Could not load your saved cart.')
          if (!user) setItems(readStorage(LIVE_GUEST_STORAGE_KEY))
        }
      } finally {
        if (active) {
          setRemoteReady(true)
          setLoading(false)
        }
      }
    }

    hydrate()
    return () => { active = false }
  }, [authReady, user, refreshKey])

  useEffect(() => {
    try {
      if (USE_MOCK_DATA) localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(items))
      else if (!user) localStorage.setItem(LIVE_GUEST_STORAGE_KEY, JSON.stringify(items))
    } catch {
      setError('Cart storage is unavailable in this browser.')
    }
  }, [items, user])

  useEffect(() => {
    if (USE_MOCK_DATA || !authReady || !remoteReady) return
    const currentRequest = ++requestId.current
    const timer = setTimeout(async () => {
      try {
        const view = user ? await cartService.saveCart(items) : await cartService.quote(items)
        if (currentRequest !== requestId.current) return
        const canonical = fromCartView(view)
        setItems((current) => (sameCart(current, canonical) ? current : canonical))
        setError(null)
      } catch (requestError) {
        if (currentRequest === requestId.current) {
          setError(requestError.message || 'Could not sync your cart.')
        }
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [items, user, authReady, remoteReady])

  const addItem = useCallback((item) => {
    setItems((previous) => {
      const key = item.signature || item.id
      const existing = previous.find((current) => (current.signature || current.id) === key)
      if (existing) {
        return previous.map((current) =>
          (current.signature || current.id) === key ? { ...current, qty: current.qty + (item.qty || 1) } : current
        )
      }
      return [...previous, { ...item, qty: item.qty || 1 }]
    })
  }, [])

  const updateQty = useCallback((id, delta) => {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    )
  }, [])

  const removeItem = useCallback((id) => {
    setItems((previous) => previous.filter((item) => item.id !== id))
  }, [])

  const clear = useCallback(async () => {
    setItems([])
    if (!USE_MOCK_DATA && user) {
      try {
        await cartService.clearSavedCart()
      } catch (requestError) {
        setError(requestError.message || 'Could not clear the saved cart.')
        toast.error(requestError.message || 'Could not clear the saved cart.')
      }
    }
  }, [user])

  const refresh = useCallback(() => setRefreshKey((current) => current + 1), [])
  const count = useMemo(() => items.reduce((sum, item) => sum + item.qty, 0), [items])
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.price * item.qty, 0), [items])
  const value = useMemo(
    () => ({ items, loading, error, addItem, updateQty, removeItem, clear, refresh, count, subtotal }),
    [items, loading, error, addItem, updateQty, removeItem, clear, refresh, count, subtotal]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}
