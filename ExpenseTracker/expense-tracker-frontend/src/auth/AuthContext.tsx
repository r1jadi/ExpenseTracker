import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { toast } from 'sonner'
import { api, setAuthToken, setUnauthorizedHandler } from '../lib/api'
import type { AuthResponse, User } from '../lib/types'
import { AuthContext, useAuth, type AuthContextValue } from './useAuth'

const STORAGE_KEY = 'expense-tracker.session'

interface Session {
  token: string
  expiresAt: string
  user: User
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Session
    if (new Date(session.expiresAt).getTime() <= Date.now()) return null
    setAuthToken(session.token)
    return session
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)
  const queryClient = useQueryClient()

  // Keep the API client's token in sync before any child effect fires a request.
  useLayoutEffect(() => setAuthToken(session?.token ?? null), [session])

  const save = useCallback((auth: AuthResponse) => {
    const next: Session = { token: auth.token, expiresAt: auth.expiresAt, user: auth.user }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setAuthToken(next.token)
    setSession(next)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setAuthToken(null)
    setSession(null)
    queryClient.clear() // don't leave the previous user's data in the cache
  }, [queryClient])

  // Sign out when the token expires, or when the API rejects it.
  useEffect(() => {
    if (!session) return
    const ms = new Date(session.expiresAt).getTime() - Date.now()
    const timer = setTimeout(() => {
      logout()
      toast.info('Your session expired. Please sign in again.')
    }, Math.max(ms, 0))
    return () => clearTimeout(timer)
  }, [session, logout])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      toast.info('Your session expired. Please sign in again.')
    })
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user.roles.includes('Admin') ?? false,
      login: async (email, password) => save(await api.post<AuthResponse>('/auth/login', { email, password })),
      register: async (userName, email, password) =>
        save(await api.post<AuthResponse>('/auth/register', { userName, email, password })),
      updateSession: save,
      logout,
    }),
    [session, save, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

/** Sends signed-out visitors to the login page, then back to where they were going. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) return <Navigate to="/" replace />
  return children
}
