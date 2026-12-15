import { apiRequest } from './api'

export interface AuthRole {
  id: number
  name: 'admin' | 'staff' | 'student' | string
  description?: string | null
}

export interface AuthFacultySummary {
  id: number
  slug: string
  name: string
  short_name: string
}

export interface AuthUser {
  id: number
  name: string
  email: string
  role_id: number
  faculty_id?: number | null
  role?: AuthRole | null
  faculty?: AuthFacultySummary | null
  google_id?: string | null
  telegram_id?: string | null
  telegram_username?: string | null
  avatar?: string | null
  email_verified_at?: string | null
  created_at?: string
  updated_at?: string
}

export interface AuthResponse {
  message: string
  user: AuthUser
  token: string
}

export interface UserResponse {
  message: string
  user: AuthUser
}

export interface LogoutResponse {
  message: string
}

export interface GoogleRedirectResponse {
  url: string
}

export interface TelegramConfigResponse {
  enabled: boolean
  bot_id: string | null
  bot_username: string | null
}

export interface TelegramAuthPayload {
  id: number | string
  first_name: string
  last_name?: string
  username?: string
  photo_url?: string
  auth_date: number | string
  hash: string
}

export interface LoginApiPayload {
  email: string
  password: string
}

export interface RegisterApiPayload {
  name: string
  email: string
  password: string
  password_confirmation: string
}

export function loginApi(payload: LoginApiPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export function registerApi(payload: RegisterApiPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export function fetchCurrentUserApi(): Promise<UserResponse> {
  return apiRequest<UserResponse>('/auth/user', {
    method: 'GET',
  })
}

export function logoutApi(): Promise<LogoutResponse> {
  return apiRequest<LogoutResponse>('/auth/logout', {
    method: 'POST',
  })
}

export function getGoogleAuthUrlApi(): Promise<GoogleRedirectResponse> {
  return apiRequest<GoogleRedirectResponse>('/auth/google', {
    method: 'GET',
    skipAuth: true,
  })
}

export function handleGoogleCallbackApi(queryString: string): Promise<AuthResponse> {
  const normalizedQuery = queryString
    ? queryString.startsWith('?')
      ? queryString
      : `?${queryString}`
    : ''
  return apiRequest<AuthResponse>(`/auth/google/callback${normalizedQuery}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function getTelegramConfigApi(): Promise<TelegramConfigResponse> {
  return apiRequest<TelegramConfigResponse>('/auth/telegram/config', {
    method: 'GET',
    skipAuth: true,
  })
}

export function loginWithTelegramCallbackApi(
  payload: TelegramAuthPayload,
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/telegram/callback', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export interface ForgotPasswordApiPayload {
  email: string
}

export interface ForgotPasswordResponse {
  message: string
  expires_in_minutes?: number
  retry_after_seconds?: number
}

export interface VerifyResetOtpApiPayload {
  email: string
  otp: string
}

export interface VerifyResetOtpResponse {
  message: string
  verified: boolean
}

export interface ResetPasswordApiPayload {
  email: string
  otp: string
  password: string
  password_confirmation: string
}

export function forgotPasswordApi(
  payload: ForgotPasswordApiPayload,
): Promise<ForgotPasswordResponse> {
  return apiRequest<ForgotPasswordResponse>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export function verifyResetOtpApi(
  payload: VerifyResetOtpApiPayload,
): Promise<VerifyResetOtpResponse> {
  return apiRequest<VerifyResetOtpResponse>('/auth/verify-reset-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export function resetPasswordApi(
  payload: ResetPasswordApiPayload,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}
