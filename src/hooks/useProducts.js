import { useCallback, useEffect, useState } from 'react'
import { productService } from '../services/productService'

// Loads the menu through productService, so the UI gets real loading / error /
// retry states and works unchanged once the API is live. The result is cached for
// the session, so revisiting the menu is instant.
let cache = null

export function invalidateProductsCache() {
  cache = null
}

export function useProducts() {
  const [state, setState] = useState(() =>
    cache ? { products: cache, loading: false, error: null } : { products: [], loading: true, error: null }
  )

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const products = await productService.getProducts()
      cache = products
      setState({ products, loading: false, error: null })
    } catch (err) {
      setState({ products: [], loading: false, error: err.message || 'Could not load the menu.' })
    }
  }, [])

  useEffect(() => {
    if (!cache) load()
  }, [load])

  const reload = useCallback(() => {
    cache = null
    load()
  }, [load])

  return { ...state, reload }
}
