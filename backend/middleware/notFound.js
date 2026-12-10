import ApiError from '../utils/ApiError.js'

// Runs after every route. Anything that reaches it matched no route.
export default function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`))
}
