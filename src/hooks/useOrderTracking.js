import { useCallback, useEffect, useState } from 'react'
import { useOrders } from '../context/OrderContext'
import { USE_MOCK_DATA } from '../services/api'
import { orderService } from '../services/orderService'

export function useOrderTracking(id) {
  const { getOrder, advanceStage, stages } = useOrders()
  const [remoteOrder, setRemoteOrder] = useState(null)
  const [loading, setLoading] = useState(Boolean(id) && !USE_MOCK_DATA)
  const [error, setError] = useState(null)
  const [simulating, setSimulating] = useState(false)

  const refresh = useCallback(async () => {
    if (!id || USE_MOCK_DATA) return null
    setError(null)
    try {
      const current = await orderService.getOrder(id)
      setRemoteOrder(current)
      return current
    } catch (requestError) {
      setError(requestError.message || 'Could not load this order.')
      setRemoteOrder(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (!id || USE_MOCK_DATA) {
      setRemoteOrder(null)
      setLoading(false)
      return undefined
    }
    let active = true
    let timer
    const poll = async () => {
      setError(null)
      try {
        const current = await orderService.getOrder(id)
        if (!active) return
        setRemoteOrder(current)
        setLoading(false)
        if (!['Delivered', 'Cancelled'].includes(current.status)) {
          timer = setTimeout(poll, 10000)
        }
      } catch (requestError) {
        if (!active) return
        setError(requestError.message || 'Could not load this order.')
        setLoading(false)
      }
    }
    setLoading(true)
    poll()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [id])

  const order = USE_MOCK_DATA ? getOrder(id) : remoteOrder
  const stageIndex = order ? Math.max(0, stages.indexOf(order.status)) : -1
  const isCancelled = order?.status === 'Cancelled'
  const isFinal = order?.status === 'Delivered' || isCancelled

  useEffect(() => {
    if (!USE_MOCK_DATA || !simulating || !order?.id) return undefined
    if (isFinal) {
      setSimulating(false)
      return undefined
    }
    const timer = setTimeout(() => advanceStage(order.id), 6000)
    return () => clearTimeout(timer)
  }, [simulating, order, isFinal, advanceStage])

  return {
    order,
    stageIndex,
    isFinal,
    isCancelled,
    loading,
    error,
    refresh,
    simulating,
    startSimulation: useCallback(() => setSimulating(true), []),
    stopSimulation: useCallback(() => setSimulating(false), []),
    connection: USE_MOCK_DATA
      ? { mode: 'demo', label: 'Demo link · local store' }
      : { mode: 'live', label: 'Live status · refreshes every 10s' },
  }
}
