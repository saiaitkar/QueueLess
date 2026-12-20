import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createLogger, defineConfig, loadEnv } from 'vite'

// Live-update sockets are cut whenever the backend restarts (nodemon) or a
// tab closes. Vite reports that as "ws proxy error: ECONNRESET", which is
// expected and harmless, so keep it out of the terminal.
const logger = createLogger()
const logError = logger.error
logger.error = (msg, options) => {
  if (msg.includes('ws proxy') && msg.includes('ECONNRESET')) return
  logError(msg, options)
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Where the Express backend runs during development
  const backend = env.VITE_BACKEND_URL || 'http://localhost:5000'

  return {
    customLogger: logger,
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      // Forward API and Socket.IO calls to the backend, so the browser
      // only ever talks to one address and CORS never gets in the way.
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/socket.io': { target: backend, changeOrigin: true, ws: true },
      },
    },
  }
})
