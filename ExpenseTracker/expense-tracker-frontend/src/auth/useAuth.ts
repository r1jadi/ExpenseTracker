import { createContext, use } from 'react'
import type { AuthResponse, User } from '../lib/types'

export interface AuthContextValue {
  user: User | null
  isAdmin: boolean
  login: (email: string, password: string) => Promise<void>
  register: (userName: string, email: string, password: string) => Promise<void>
  /** Replace the session after the profile changed (the API returns a fresh token). */
  updateSession: (auth: AuthResponse) => void
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
