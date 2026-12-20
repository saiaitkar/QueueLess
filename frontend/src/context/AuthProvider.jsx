import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { TOKEN_KEY, USER_KEY } from '../api/client'
import { setSocketAuth } from '../lib/socket'
import { AuthContext } from './auth-context'

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null
  } catch {
    return null
  }
}

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(() => (localStorage.getItem(TOKEN_KEY) ? readStoredUser() : null))
  const [ready, setReady] = useState(() => !localStorage.getItem(TOKEN_KEY))

  const saveSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken)
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }, [])

  // Keep the socket's identity in step with the login
  useEffect(() => {
    setSocketAuth(token)
  }, [token])

  // Check the saved session is still valid (and refresh the user's details)
  useEffect(() => {
    if (!token) return
    let cancelled = false
    api
      .get('/auth/me')
      .then(({ data }) => {
        if (cancelled) return
        setUser(data.user)
        localStorage.setItem(USER_KEY, JSON.stringify(data.user))
      })
      .catch((error) => {
        if (!cancelled && error.response?.status === 401) logout()
      })
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [token, logout])

  useEffect(() => {
    window.addEventListener('queueless:unauthorized', logout)
    return () => window.removeEventListener('queueless:unauthorized', logout)
  }, [logout])

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/auth/login', { email, password })
      saveSession(data.token, data.user)
      return data.user
    },
    [saveSession],
  )

  const register = useCallback(
    async (details) => {
      const { data } = await api.post('/auth/register', details)
      saveSession(data.token, data.user)
      return data.user
    },
    [saveSession],
  )

  const value = useMemo(
    () => ({ user, token, ready, login, register, logout }),
    [user, token, ready, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
