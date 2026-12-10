import env from '../config/env.js'

// Central error handler. Always responds with { success: false, message }.
// Express 5 forwards errors thrown/rejected in async handlers here automatically.
// eslint-disable-next-line no-unused-vars
export default function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || err.status || 500
  let message = err.message || 'Internal server error'
  let details = err.details

  if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation
    statusCode = 400
    message = 'Validation failed'
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }))
  } else if (err.name === 'CastError') {
    // e.g. an invalid ObjectId in a URL
    statusCode = 400
    message = `Invalid ${err.path}: ${err.value}`
  } else if (err.code === 11000) {
    // Mongo duplicate key
    statusCode = 409
    const field = Object.keys(err.keyPattern || {})[0]
    message = field ? `A record with that ${field} already exists` : 'Duplicate value'
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400
    message = 'Invalid JSON in request body'
  } else if (err.type === 'entity.too.large') {
    statusCode = 413
    message = 'Request body too large'
  }

  // Errors we threw on purpose (ApiError, e.g. 501 "not available yet") are expected: no log noise
  // and their message is safe to show. Anything else with a 5xx status is a bug or an outage.
  if (statusCode >= 500 && err.name !== 'ApiError') {
    console.error(`[error] ${req.method} ${req.originalUrl} -> ${statusCode}`, err)
    // Never leak internals for unexpected errors in production.
    if (env.isProduction) message = 'Internal server error'
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(!env.isProduction && statusCode >= 500 ? { stack: err.stack } : {}),
  })
}
