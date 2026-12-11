import { toast } from 'sonner'

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api'
const SLOW_TOAST = 'server-waking-up'

let authToken: string | null = null
let onUnauthorized: (() => void) | null = null

/** Called by the AuthProvider so every request carries the current token. */
export function setAuthToken(token: string | null) {
  authToken = token
}

/** Called by the AuthProvider so an expired/invalid token signs the user out. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

/** An error from the API, with per-field validation messages when the server sent them. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface ProblemDetails {
  title?: string
  detail?: string
  errors?: Record<string, string[]>
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  // Free hosting plans put the API to sleep when idle; the first request can take up to a minute.
  const slowNotice = setTimeout(
    () => toast.loading('Waking up the server… this can take up to a minute.', { id: SLOW_TOAST }),
    4000,
  )

  let response: Response
  try {
    response = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Is the API running?")
  } finally {
    clearTimeout(slowNotice)
    toast.dismiss(SLOW_TOAST)
  }

  if (response.status === 401 && authToken && !path.startsWith('/auth/login')) {
    onUnauthorized?.()
  }

  if (!response.ok) {
    let problem: ProblemDetails = {}
    try {
      problem = await response.json()
    } catch {
      /* not JSON */
    }
    const fieldErrors: Record<string, string> = {}
    for (const [field, messages] of Object.entries(problem.errors ?? {})) {
      if (messages.length) fieldErrors[field] = messages[0]
    }
    const message =
      problem.detail ??
      (Object.keys(fieldErrors).length ? Object.values(fieldErrors)[0] : undefined) ??
      problem.title ??
      defaultMessage(response.status)
    throw new ApiError(response.status, message, fieldErrors)
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

function defaultMessage(status: number) {
  switch (status) {
    case 401:
      return 'Please sign in again.'
    case 403:
      return "You don't have permission to do that."
    case 404:
      return 'Not found.'
    case 429:
      return 'Too many attempts. Please wait a minute and try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}
