import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authService } from '../services/authService'
import { USE_MOCK_DATA } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (USE_MOCK_DATA ? authService.getStoredUser() : null))
  const [isReady, setIsReady] = useState(USE_MOCK_DATA)

  useEffect(() => {
    if (USE_MOCK_DATA) return
    let active = true
    authService.getCurrentUser()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setIsReady(true)
      })
    return () => { active = false }
  }, [])

  const value = useMemo(
    () => ({
      user,
      isReady,
      isDemo: USE_MOCK_DATA,
      async login(credentials) {
        const res = await authService.login(credentials)
        setUser(res.user)
        return res
      },
      async register(payload) {
        const res = await authService.register(payload)
        setUser(res.user)
        return res
      },
      async adminLogin(payload) {
        const res = await authService.adminLogin(payload)
        setUser(res.user)
        return res
      },
      async forgotPassword(email) {
        return authService.forgotPassword(email)
      },
      async logout() {
        try {
          await authService.logout()
        } finally {
          setUser(null)
        }
      },
    }),
    [user, isReady]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
