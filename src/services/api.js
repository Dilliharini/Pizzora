// Central API layer — the ONLY place that knows how to talk to the backend.
//
//   VITE_API_BASE_URL   base URL of the Express API (default "/api")
//   VITE_USE_MOCK_DATA  set to "true" only to run the local demo with mock data
//
// SECURITY: every VITE_* variable is bundled into the public JavaScript. Never put
// secrets (JWT secret, Razorpay key secret, database URI) in them. The frontend
// only ever holds public values; secrets stay on the server.
//
// Auth: requests send cookies (credentials: 'include') so a JWT stored by the
// backend in an httpOnly cookie works without the frontend touching the token.

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')
export const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA === 'true'

// Simulated network delay for mock mode, so loading states are real, not decorative.
export const mockLatency = (ms = 400) => new Promise((resolve) => setTimeout(resolve, ms))

async function request(path, { headers, ...options } = {}) {
  let res
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers: { 'Content-Type': 'application/json', ...headers },
    })
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.')
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `Request failed (${res.status})`)
  }
  return res.status === 204 ? null : res.json()
}

export const api = {
  get: (path) => request(path),
  post: (path, data, headers) => request(path, { method: 'POST', body: JSON.stringify(data), headers }),
  put: (path, data) => request(path, { method: 'PUT', body: JSON.stringify(data) }),
  patch: (path, data) => request(path, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (path) => request(path, { method: 'DELETE' }),
}
