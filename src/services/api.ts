const DEFAULT_API_BASE_URL = 'http://localhost:8000/api/v1'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export const AUTH_TOKEN_STORAGE_KEY = 'urs_auth_token'
export const AUTH_USER_STORAGE_KEY = 'urs_auth_user'

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null
  return (
    window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ||
    window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  )
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  )
}

export interface ApiRequestOptions extends RequestInit {
  token?: string | null
  skipAuth?: boolean
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { token, skipAuth = false, headers: customHeaders, body, ...rest } = options

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const url = `${API_BASE_URL}${normalizedEndpoint}`

  const headers = new Headers(customHeaders)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }
  if (body && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (!skipAuth) {
    const bearerToken = token !== undefined ? token : getStoredAuthToken()
    if (bearerToken) {
      headers.set('Authorization', `Bearer ${bearerToken}`)
    }
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body,
    })
  } catch (error) {
    if (isAbortError(error)) {
      throw error
    }
    throw new ApiError(
      0,
      'Unable to connect to the authentication server. Please verify that the backend API is running.',
    )
  }

  const contentType = response.headers.get('content-type') || ''
  let data: unknown = null

  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const payload = (data && typeof data === 'object' ? data : {}) as {
      message?: string
      errors?: Record<string, string[]>
    }
    const message =
      payload.message || `Request failed with status ${response.status}.`
    throw new ApiError(response.status, message, payload.errors)
  }

  return data as T
}
