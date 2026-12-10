import dns from 'node:dns'
import mongoose from 'mongoose'
import env from './env.js'

// This network refuses Node's default DNS resolver; use Google DNS before Atlas SRV lookup.
dns.setServers(['8.8.8.8', '8.8.4.4'])

mongoose.set('strictQuery', true)

const STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
  99: 'uninitialized',
}

// Human-readable connection state, read live from Mongoose on every call.
export const getDbState = () => STATES[mongoose.connection.readyState] ?? 'unknown'

function sanitizeDiagnostic(value) {
  let message = String(value ?? '')
  const secrets = [env.mongodbUri, env.jwtSecret]

  try {
    const uri = new URL(env.mongodbUri)
    if (uri.username) secrets.push(decodeURIComponent(uri.username))
    if (uri.password) secrets.push(decodeURIComponent(uri.password))
  } catch {
    // A malformed URI cannot be parsed for credentials; the URI pattern is still redacted below.
  }

  for (const secret of secrets.filter(Boolean)) {
    message = message.replaceAll(secret, '[redacted]')
  }

  return message.replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[redacted MongoDB URI]')
}

export async function connectDB() {
  try {
    const conn = await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000, // fail fast with a clear message instead of hanging
    })
    // Runtime events after a successful first connection (the driver reconnects by itself).
    mongoose.connection.on('disconnected', () => console.warn('[db] MongoDB disconnected'))
    mongoose.connection.on('reconnected', () => console.log('[db] MongoDB reconnected'))
    mongoose.connection.on('error', (err) => console.error(`[db] MongoDB error: ${err.name}`))
    // Log host and database only. Never log the URI: it contains the password.
    console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`)
    return conn
  } catch (err) {
    const describeError = (error) => {
      const details = []
      const seen = new Set()
      let cause = error
      while (cause && !seen.has(cause)) {
        seen.add(cause)
        details.push({
          name: cause.name,
          message: sanitizeDiagnostic(cause.message),
          ...(cause.code !== undefined && { code: sanitizeDiagnostic(cause.code) }),
          ...(cause.codeName !== undefined && { codeName: sanitizeDiagnostic(cause.codeName) }),
        })
        cause = cause.cause
      }
      return details
    }

    const diagnostics = {
      error: describeError(err),
      ...(err.reason?.servers && {
        servers: [...err.reason.servers].map(([address, server]) => ({
          address,
          state: server.type,
          error: describeError(server.error),
        })),
      }),
    }
    console.error('[db] MongoDB connection diagnostic:', JSON.stringify(diagnostics))

    // err.message can echo parts of the connection string, so surface only the error
    // type plus a safe hint.
    const diagnosticText = JSON.stringify(diagnostics)
    let hint = 'Check MONGODB_URI in backend/.env.'
    if (/ERR_SSL|TLS|SSL/i.test(diagnosticText)) {
      hint = 'TLS negotiation failed before authentication. Check for TLS inspection or filtering by a VPN, proxy, firewall, or endpoint security software.'
    } else if (/auth/i.test(diagnosticText)) {
      hint = 'Authentication failed: check the database user and password in MONGODB_URI (URL-encode special characters).'
    } else if (/ENOTFOUND|ECONNREFUSED|timed out|selection/i.test(diagnosticText)) {
      hint = 'Cannot reach Atlas: check your internet connection and that your IP is in Atlas > Network Access.'
    }
    throw new Error(`MongoDB connection failed (${err.name}). ${hint}`)
  }
}

export async function disconnectDB() {
  mongoose.connection.removeAllListeners('disconnected') // an intentional close is not a warning
  await mongoose.connection.close()
}
