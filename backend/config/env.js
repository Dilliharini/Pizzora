import dotenv from 'dotenv'

// Loads backend/.env into process.env (a no-op if the file is absent, e.g. in production
// where the host injects variables). Must be imported before anything reads process.env.
dotenv.config({ quiet: true })

const required = ['MONGODB_URI', 'JWT_SECRET']

const missing = required.filter((key) => !process.env[key]?.trim())
if (missing.length > 0) {
  const hint = missing.includes('JWT_SECRET')
    ? ' Generate a JWT secret with: npm run generate-secret'
    : ''
  throw new Error(
    `Missing required environment variable(s): ${missing.join(', ')}. ` +
      `Add them to backend/.env (see backend/.env.example).${hint}`
  )
}

if (/USERNAME|PASSWORD|<.*>/.test(process.env.MONGODB_URI)) {
  throw new Error(
    'MONGODB_URI in backend/.env still contains placeholder text. ' +
      'Replace USERNAME and PASSWORD with your MongoDB Atlas database user credentials.'
  )
}

const jwtSecret = process.env.JWT_SECRET.trim()
if (jwtSecret.length < 32 || /replace|change|your[-_ ]|secret-here|placeholder/i.test(jwtSecret)) {
  throw new Error(
    'JWT_SECRET in backend/.env is too short or still a placeholder (need 32+ random characters). ' +
      'Generate one with: npm run generate-secret'
  )
}

const toList = (value) =>
  String(value || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)

const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase()
if (!['lax', 'strict', 'none'].includes(sameSite)) {
  throw new Error('COOKIE_SAME_SITE must be one of: lax, strict, none')
}

const isProduction = process.env.NODE_ENV === 'production'

const businessTimezone = process.env.BUSINESS_TIMEZONE?.trim() || 'Asia/Kolkata'
try {
  new Intl.DateTimeFormat('en-CA', { timeZone: businessTimezone })
} catch {
  throw new Error(`BUSINESS_TIMEZONE "${businessTimezone}" is not a valid IANA time zone (e.g. Asia/Kolkata)`)
}

const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI.trim(),
  // Comma-separated list of browser origins allowed to call the API.
  clientUrls: toList(process.env.CLIENT_URL || 'http://localhost:5173'),
  jwtSecret,
  jwtExpiresDays: Number(process.env.JWT_EXPIRES_DAYS) > 0 ? Number(process.env.JWT_EXPIRES_DAYS) : 7,
  cookieSameSite: sameSite,
  // Browsers require Secure for SameSite=None, and we always want it in production.
  cookieSecure: isProduction || sameSite === 'none',
  // Set TRUST_PROXY=true when deployed behind a reverse proxy/load balancer (Render, Railway,
  // Nginx...) so rate limiting sees real client IPs and secure cookies work.
  trustProxy: process.env.TRUST_PROXY === 'true',
  // Failed login/register attempts allowed per IP per 15 minutes.
  // Time zone used for order dates/times and the dashboard's day buckets.
  businessTimezone,
  // Orders one IP may place per hour (guests can order, so this limits spam).
  orderRateLimitMax: Number(process.env.ORDER_RATE_LIMIT_MAX) > 0 ? Number(process.env.ORDER_RATE_LIMIT_MAX) : 30,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) > 0 ? Number(process.env.AUTH_RATE_LIMIT_MAX) : 10,
})

export default env
