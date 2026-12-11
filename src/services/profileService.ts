import { apiRequest } from './api'
import type { AuthFacultySummary, AuthRole } from './authService'

export interface ApiUserProfile {
  id: number
  name: string
  email: string
  avatar: string | null
  role: AuthRole | null
  faculty: AuthFacultySummary | null
  contact_info: {
    email: string
    phone: string | null
    current_address: string | null
    province_city: string | null
    district: string | null
    commune: string | null
  }
  preferences: {
    preferred_language: 'en' | 'km' | string
    email_notifications: boolean
    in_app_notifications: boolean
  }
  latest_application: {
    id: number
    reference_number: string
    academic_year: string
    status: string
    status_label: string
    faculty: { id: number; name: string; slug: string } | null
    major: { id: number; name: string; slug: string } | null
    personal_info: {
      id: number
      application_id: number
      full_name_english: string | null
      full_name_khmer: string | null
      gender: string | null
      date_of_birth: string | null
      nationality: string | null
    } | null
  } | null
  created_at: string | null
}

export interface UpdateProfilePayload {
  name?: string
  email?: string
  phone?: string | null
  current_address?: string | null
  province_city?: string | null
  district?: string | null
  commune?: string | null
  preferred_language?: 'en' | 'km'
  email_notifications?: boolean
  in_app_notifications?: boolean
}

export interface ChangePasswordPayload {
  current_password: string
  password: string
  password_confirmation: string
}

export function fetchProfileApi(): Promise<{ message: string; data: ApiUserProfile }> {
  return apiRequest<{ message: string; data: ApiUserProfile }>('/profile', {
    method: 'GET',
  })
}

export function updateProfileApi(
  payload: UpdateProfilePayload,
): Promise<{ message: string; data: ApiUserProfile }> {
  return apiRequest<{ message: string; data: ApiUserProfile }>('/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function changePasswordApi(
  payload: ChangePasswordPayload,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/profile/password', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function uploadProfileAvatarApi(
  file: File,
): Promise<{ message: string; data: ApiUserProfile }> {
  const formData = new FormData()
  formData.append('avatar', file)
  return apiRequest<{ message: string; data: ApiUserProfile }>('/profile/avatar', {
    method: 'POST',
    body: formData,
  })
}
