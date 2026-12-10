import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import env from './config/env.js'
import routes from './routes/index.js'
import notFound from './middleware/notFound.js'
import errorHandler from './middleware/errorHandler.js'

const app = express()

app.disable('x-powered-by')
if (env.trustProxy) app.set('trust proxy', 1)
app.use(helmet())

// The Vite frontend sends cookies (credentials: 'include'), so a specific origin
// (never '*') and credentials: true are both required.
app.use(
  cors({
    origin(origin, callback) {
      // No Origin header = non-browser client (Postman, curl, health probes).
      if (!origin || env.clientUrls.includes(origin)) return callback(null, true)
      return callback(null, false)
    },
    credentials: true,
  })
)

app.use(morgan(env.isProduction ? 'combined' : 'dev'))
app.use(express.json({ limit: '10kb' }))
app.use(express.urlencoded({ extended: false, limit: '10kb' }))
app.use(cookieParser())

app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)

export default app
