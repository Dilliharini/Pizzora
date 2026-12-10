// Config and app are imported dynamically so that a configuration problem (missing or
// placeholder .env values) is reported as one clear line instead of a stack trace.
let server
let disconnectDB

async function start() {
  const { default: env } = await import('./config/env.js')
  const { connectDB, disconnectDB: disconnect } = await import('./config/db.js')
  const { default: app } = await import('./app.js')
  disconnectDB = disconnect

  await connectDB() // fail fast: do not accept traffic without a database

  server = app.listen(env.port, () => {
    console.log(`[server] PIZZORA API (${env.nodeEnv}) listening on http://localhost:${env.port}`)
    console.log(`[server] Health check: http://localhost:${env.port}/api/health`)
  })
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[server] Port ${env.port} is already in use. Set a different PORT in backend/.env.`)
    } else {
      console.error('[server] Server error:', err.message)
    }
    process.exit(1)
  })
}

async function shutdown(signal) {
  console.log(`\n[server] ${signal} received, shutting down...`)
  const force = setTimeout(() => process.exit(1), 10000)
  force.unref()
  try {
    if (server) await new Promise((resolve) => server.close(resolve))
    if (disconnectDB) await disconnectDB()
  } finally {
    process.exit(0)
  }
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled rejection:', reason)
  shutdown('unhandledRejection')
})

start().catch((err) => {
  console.error(`[server] Startup failed: ${err.message}`)
  process.exit(1)
})
