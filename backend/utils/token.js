import jwt from 'jsonwebtoken'
import env from '../config/env.js'

export const COOKIE_NAME = 'pizzora_token'

const cookieOptions = () => ({
  httpOnly: true, // not readable from JavaScript, so XSS cannot steal the session
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/',
})

export function signToken(user) {
  return jwt.sign({ role: user.role }, env.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user._id),
    expiresIn: `${env.jwtExpiresDays}d`,
  })
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] })
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: env.jwtExpiresDays * 24 * 60 * 60 * 1000,
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions())
}
