// Small dependency-free validators. All of them type-check first, which also blocks
// NoSQL-operator injection (e.g. { "email": { "$gt": "" } }).
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const PASSWORD_MIN = 6 // matches the frontend form rule
export const PASSWORD_MAX_BYTES = 72 // bcrypt only uses the first 72 bytes

export const isString = (v, { min = 1, max = Infinity } = {}) =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max

export const isEmail = (v) => typeof v === 'string' && v.length <= 254 && EMAIL_RE.test(v.trim())

export const isPassword = (v, min = PASSWORD_MIN) =>
  typeof v === 'string' && v.length >= min && Buffer.byteLength(v) <= PASSWORD_MAX_BYTES

export const isPlainNumber = (v) => typeof v === 'number' && Number.isFinite(v)
