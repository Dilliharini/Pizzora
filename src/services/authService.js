import { api, USE_MOCK_DATA, mockLatency } from './api'
import { DEMO_ADMIN_PROFILE } from '../data/mockUsers'

const DEMO_KEY = 'pizzora_demo_user'

// Demo auth adapter — clearly NOT secure. Passwords are never stored anywhere;
// in mock mode any email/password pair is accepted for preview purposes only.
// In live mode the JWT stays in the backend's httpOnly cookie.

function makeUser({ name, email }) {
  return {
    id: `demo-${Date.now()}`,
    name: name || email.split('@')[0].replace(/[._]/g, ' '),
    email,
    role: 'customer',
  }
}

export const authService = {
  async register({ name, email, password }) {
    if (USE_MOCK_DATA) {
      await mockLatency(600)
      const user = makeUser({ name, email })
      sessionStorage.setItem(DEMO_KEY, JSON.stringify(user))
      return { user, demo: true }
    }
    return api.post('/auth/register', { name, email, password })
  },
  async login({ email, password, remember }) {
    if (USE_MOCK_DATA) {
      await mockLatency(600)
      const user = makeUser({ email })
      const store = remember ? localStorage : sessionStorage
      store.setItem(DEMO_KEY, JSON.stringify(user))
      return { user, demo: true }
    }
    return api.post('/auth/login', { email, password })
  },
  async adminLogin({ email, password }) {
    if (USE_MOCK_DATA) {
      await mockLatency(600)
      const user = { ...makeUser({ email, name: DEMO_ADMIN_PROFILE.name }), role: 'admin' }
      sessionStorage.setItem(DEMO_KEY, JSON.stringify(user))
      return { user, demo: true }
    }
    return api.post('/auth/admin/login', { email, password })
  },
  async getCurrentUser() {
    if (USE_MOCK_DATA) return { user: this.getStoredUser() }
    return api.get('/auth/me')
  },
  async forgotPassword(email) {
    if (USE_MOCK_DATA) {
      await mockLatency(600)
      return { sent: true, demo: true }
    }
    return api.post('/auth/forgot-password', { email })
  },
  getStoredUser() {
    try {
      const raw = sessionStorage.getItem(DEMO_KEY) || localStorage.getItem(DEMO_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  },
  // POST /api/auth/logout clears the backend's httpOnly cookie (real mode only).
  async logout() {
    sessionStorage.removeItem(DEMO_KEY)
    localStorage.removeItem(DEMO_KEY)
    if (!USE_MOCK_DATA) await api.post('/auth/logout')
  },
}
