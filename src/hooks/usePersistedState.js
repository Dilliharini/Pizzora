import { useEffect, useState } from 'react'

// useState for a JSON value (array by default) that is mirrored to localStorage and kept in sync
// across browser tabs. It is what makes the demo feel "live": change an order's
// status in the admin tab and the customer's tracking tab updates by itself.
// Later the stores can swap this for API calls + Socket.IO events.
export function usePersistedState(key, getSeed, validate = Array.isArray) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (validate(parsed)) return parsed
      }
    } catch {
      /* storage unavailable or corrupt — fall back to seed */
    }
    return getSeed()
  })

  useEffect(() => {
    try {
      const next = JSON.stringify(state)
      if (localStorage.getItem(key) !== next) localStorage.setItem(key, next)
    } catch {
      /* storage full or unavailable */
    }
  }, [key, state])

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== key || !e.newValue) return
      try {
        const parsed = JSON.parse(e.newValue)
        if (validate(parsed)) setState(parsed)
      } catch {
        /* ignore malformed data */
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, validate])

  return [state, setState]
}
