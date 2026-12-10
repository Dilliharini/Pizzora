import { getDbState } from '../config/db.js'

// GET /api/health
export const getHealth = (_req, res) => {
  const database = getDbState()
  const ok = database === 'connected'
  res.status(ok ? 200 : 503).json({
    success: ok,
    message: ok ? 'PIZZORA API is running' : 'PIZZORA API is running, but the database is not connected',
    database,
  })
}
