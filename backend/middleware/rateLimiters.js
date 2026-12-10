import { rateLimit } from 'express-rate-limit'
import env from '../config/env.js'
import ApiError from '../utils/ApiError.js'

// Brute-force protection for credential endpoints: AUTH_RATE_LIMIT_MAX (default 10) *failed*
// attempts per 15 minutes per IP. Successful requests are not counted.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.authRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, _res, next) =>
    next(new ApiError(429, 'Too many attempts. Please try again in a few minutes.')),
})

// Guests may place orders without an account, so cap *successful* order creation per IP per hour
// (rejected requests are cheap and are not counted).
export const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.orderRateLimitMax,
  skipFailedRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new ApiError(429, 'Too many orders from this network. Please try again later.')),
})
