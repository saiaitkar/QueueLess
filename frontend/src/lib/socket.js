import { io } from 'socket.io-client'

// One shared Socket.IO connection for the whole app.
// In development Vite forwards /socket.io to the backend.
let socket = null
let authToken = null

export function getSocket() {
  if (!socket) {
    socket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      // Sent on every (re)connect, so the server always sees the current login
      auth: (cb) => cb(authToken ? { token: authToken } : {}),
      reconnectionDelayMax: 5000,
    })
  }
  return socket
}

// Call after login/logout so personal notifications go to the right user
export function setSocketAuth(token) {
  if (token === authToken) return
  authToken = token || null
  if (socket) {
    socket.disconnect()
    socket.connect()
  }
}
