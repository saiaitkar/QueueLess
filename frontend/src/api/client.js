import axios from 'axios'

export const TOKEN_KEY = 'queueless.token'
export const USER_KEY = 'queueless.user'

// In development Vite forwards /api to the backend (see vite.config.js).
// Set VITE_API_URL only if the backend lives somewhere else.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Session expired or account disabled: tell the app to log out
    const hadToken = Boolean(error.config?.headers?.Authorization)
    const isLoginCall = error.config?.url?.startsWith('/auth/login')
    if (error.response?.status === 401 && hadToken && !isLoginCall) {
      window.dispatchEvent(new Event('queueless:unauthorized'))
    }
    return Promise.reject(error)
  },
)

// Readable message for any failed request
export function errorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message
  if (error?.code === 'ECONNABORTED') return 'The server took too long to answer. Try again.'
  if (error?.response?.status >= 500 || !error?.response) {
    return "Can't reach the QueueLess server. Make sure the backend is running."
  }
  return error?.message || 'Something went wrong'
}

export default api
