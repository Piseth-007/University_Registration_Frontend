import { computed, ref } from 'vue'
import {
  ApiError,
  AUTH_TOKEN_STORAGE_KEY,
  AUTH_USER_STORAGE_KEY,
  getStoredAuthToken,
} from '../services/api'
import {
  fetchCurrentUserApi,
  getGoogleAuthUrlApi,
  handleGoogleCallbackApi,
  loginApi,
  logoutApi,
  registerApi,
  type AuthResponse,
  type AuthUser,
  type LoginApiPayload,
  type RegisterApiPayload,
} from '../services/authService'

const LEGACY_AUTH_KEY = 'urs_student_authenticated'
const LEGACY_EMAIL_KEY = 'urs_student_email'

function readStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null
  const raw =
    window.localStorage.getItem(AUTH_USER_STORAGE_KEY) ||
    window.sessionStorage.getItem(AUTH_USER_STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export const authToken = ref<string | null>(getStoredAuthToken())
export const authUser = ref<AuthUser | null>(readStoredUser())
export const isAuthLoading = ref<boolean>(false)
export const isAuthInitialized = ref<boolean>(false)

export const isAuthenticated = computed<boolean>(() => Boolean(authToken.value))
export const userRoleName = computed<string>(() => authUser.value?.role?.name || 'student')
export const isStaffOrAdmin = computed<boolean>(
  () => userRoleName.value === 'admin' || userRoleName.value === 'staff',
)
export const assignedStaffFacultyId = computed<number | null>(
  () => authUser.value?.faculty_id ?? authUser.value?.faculty?.id ?? null,
)
export const assignedStaffFaculty = computed<string>(
  () => authUser.value?.faculty?.name || 'All Faculties',
)
export const officerBadgeCode = computed<string>(() => {
  if (!authUser.value) return 'STF-0001'
  const prefix = authUser.value.role?.name === 'admin' ? 'ADMIN' : 'STF'
  return `${prefix}-${String(authUser.value.id).padStart(4, '0')}`
})

export const userInitials = computed<string>(() => {
  const name = authUser.value?.name?.trim()
  if (!name) return 'ST'
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] || ''}${parts[parts.length - 1]![0] || ''}`.toUpperCase()
})

export function getDefaultRouteForUser(user?: AuthUser | null): string {
  const role = user?.role?.name
  if (role === 'admin') {
    return '/admin/reports'
  }
  if (role === 'staff') {
    return '/officer-dashboard'
  }
  return '/apply'
}

export function setAuthSession(user: AuthUser, token: string, rememberMe = true): void {
  authUser.value = user
  authToken.value = token

  if (typeof window !== 'undefined') {
    const primary = rememberMe ? window.localStorage : window.sessionStorage
    const secondary = rememberMe ? window.sessionStorage : window.localStorage

    secondary.removeItem(AUTH_TOKEN_STORAGE_KEY)
    secondary.removeItem(AUTH_USER_STORAGE_KEY)

    primary.setItem(AUTH_TOKEN_STORAGE_KEY, token)
    primary.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user))

    // Sync legacy keys used by older views
    window.localStorage.setItem(LEGACY_AUTH_KEY, 'true')
    window.localStorage.setItem(LEGACY_EMAIL_KEY, user.email)
  }
}

export function updateAuthUser(patch: Partial<AuthUser>): void {
  if (!authUser.value) return
  const updated: AuthUser = { ...authUser.value, ...patch }
  authUser.value = updated

  if (typeof window !== 'undefined') {
    const storage = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
      ? window.localStorage
      : window.sessionStorage
    storage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(updated))
    if (updated.email) {
      window.localStorage.setItem(LEGACY_EMAIL_KEY, updated.email)
    }
  }
}

export function clearAuthSession(): void {
  authUser.value = null
  authToken.value = null

  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    window.localStorage.removeItem(AUTH_USER_STORAGE_KEY)
    window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    window.sessionStorage.removeItem(AUTH_USER_STORAGE_KEY)
    window.localStorage.removeItem(LEGACY_AUTH_KEY)
    window.localStorage.removeItem(LEGACY_EMAIL_KEY)
  }
}

export async function loginWithApi(
  payload: LoginApiPayload,
  rememberMe = true,
): Promise<AuthResponse> {
  isAuthLoading.value = true
  try {
    const response = await loginApi({
      email: payload.email.trim(),
      password: payload.password,
    })
    setAuthSession(response.user, response.token, rememberMe)
    return response
  } finally {
    isAuthLoading.value = false
  }
}

export async function registerWithApi(
  payload: RegisterApiPayload,
): Promise<AuthResponse> {
  isAuthLoading.value = true
  try {
    const response = await registerApi({
      name: payload.name.trim(),
      email: payload.email.trim(),
      password: payload.password,
      password_confirmation: payload.password_confirmation,
    })
    setAuthSession(response.user, response.token, true)
    return response
  } finally {
    isAuthLoading.value = false
  }
}

export async function hydrateAuthSession(): Promise<AuthUser | null> {
  const token = getStoredAuthToken()
  if (!token) {
    clearAuthSession()
    isAuthInitialized.value = true
    return null
  }

  authToken.value = token
  try {
    const response = await fetchCurrentUserApi()
    authUser.value = response.user

    if (typeof window !== 'undefined') {
      const storage = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
        ? window.localStorage
        : window.sessionStorage
      storage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(response.user))
      window.localStorage.setItem(LEGACY_AUTH_KEY, 'true')
      window.localStorage.setItem(LEGACY_EMAIL_KEY, response.user.email)
    }

    return response.user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearAuthSession()
    }
    return authUser.value
  } finally {
    isAuthInitialized.value = true
  }
}

export async function logoutWithApi(): Promise<void> {
  isAuthLoading.value = true
  try {
    if (authToken.value) {
      await logoutApi()
    }
  } catch {
    // Clear local session even if the server token is already expired or unreachable
  } finally {
    clearAuthSession()
    isAuthLoading.value = false
  }
}

export async function redirectToGoogleOAuth(): Promise<void> {
  isAuthLoading.value = true
  try {
    const { url } = await getGoogleAuthUrlApi()
    if (!url) {
      throw new ApiError(500, 'Google login URL was not returned by the server.')
    }
    window.location.href = url
  } finally {
    isAuthLoading.value = false
  }
}

export async function completeGoogleOAuthCallback(
  queryString: string,
): Promise<AuthResponse> {
  isAuthLoading.value = true
  try {
    const response = await handleGoogleCallbackApi(queryString)
    setAuthSession(response.user, response.token, true)
    return response
  } finally {
    isAuthLoading.value = false
  }
}

export async function completeGoogleTokenLogin(token: string): Promise<AuthUser> {
  isAuthLoading.value = true
  try {
    authToken.value = token
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
    }
    const response = await fetchCurrentUserApi()
    setAuthSession(response.user, token, true)
    return response.user
  } catch (error) {
    clearAuthSession()
    throw error
  } finally {
    isAuthLoading.value = false
  }
}

export function useAuth() {
  return {
    token: authToken,
    user: authUser,
    isAuthenticated,
    isLoading: isAuthLoading,
    isInitialized: isAuthInitialized,
    roleName: userRoleName,
    isStaffOrAdmin,
    userInitials,
    login: loginWithApi,
    register: registerWithApi,
    logout: logoutWithApi,
    hydrate: hydrateAuthSession,
    redirectToGoogle: redirectToGoogleOAuth,
    completeGoogleCallback: completeGoogleOAuthCallback,
  }
}
