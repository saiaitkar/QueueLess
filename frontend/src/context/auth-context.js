import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

// Where each role lands after logging in
export function homeForRole(role) {
  if (role === 'admin') return '/admin'
  if (role === 'staff') return '/staff'
  return '/centers'
}
