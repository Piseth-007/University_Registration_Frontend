import { apiRequest } from './api'
import type { AuthFacultySummary, AuthRole } from './authService'
import type { PaginationMeta } from './notificationService'

export interface ApiAdminUser {
  id: number
  name: string
  email: string
  phone: string | null
  role_id: number
  faculty_id: number | null
  role: AuthRole | null
  faculty: AuthFacultySummary | null
  applications_count?: number
  created_at: string | null
}

export interface AdminUserListResponse {
  message: string
  summary: {
    total: number
    admin: number
    staff: number
    student: number
  }
  data: ApiAdminUser[]
  meta: PaginationMeta
}

export interface ApiSystemSettings {
  active_academic_year: string
  intake_name: string
  applications_open: boolean
  application_open_date: string | null
  application_deadline: string | null
  results_publicly_visible: boolean
  maintenance_mode: boolean
  bakong_account_id?: string
  bakong_merchant_name?: string
  bakong_merchant_city?: string
  bakong_store_label?: string
  bakong_default_fee_usd?: number
  bakong_khr_rate?: number
  bakong_qr_ttl_minutes?: number
  bakong_api_token?: string | null
}

export interface ApiAuditLog {
  id: number
  actor_id: number | null
  action: string
  target_type: string | null
  target_id: number | null
  description: string
  metadata: Record<string, unknown> | null
  ip_address: string | null
  actor: { id: number; name: string; email: string } | null
  created_at: string | null
}

export interface ApiUniversityReport {
  scoped_faculty_id: number | null
  academic_year: string
  overview: {
    total_applications: number
    draft: number
    submitted: number
    under_review: number
    need_correction: number
    resubmitted: number
    approved: number
    rejected: number
    approval_rate: number
    total_students: number
    total_staff: number
    total_faculties: number
    total_majors: number
  }
  by_faculty: Array<{
    faculty_id: number
    faculty_name: string
    short_name: string
    slug: string
    total: number
    pending_review: number
    need_correction: number
    approved: number
    rejected: number
  }>
  by_major: Array<{
    major_id: number
    major_name: string
    faculty_name: string | null
    total: number
    approved: number
    rejected: number
  }>
  examinations: {
    total_examinations: number
    published_examinations: number
    graded_candidates: number
    accepted: number
    not_accepted: number
    pending: number
    acceptance_rate: number
  }
}

export function fetchAdminUsersApi(filters?: {
  role?: string
  faculty_id?: string | number
  search?: string
  page?: number
  per_page?: number
}): Promise<AdminUserListResponse> {
  const params = new URLSearchParams()
  if (filters?.role && filters.role !== 'ALL') params.set('role', filters.role)
  if (filters?.faculty_id && filters.faculty_id !== 'ALL') {
    params.set('faculty_id', String(filters.faculty_id))
  }
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<AdminUserListResponse>(`/admin/users${query}`, {
    method: 'GET',
  })
}

export function createAdminUserApi(payload: {
  name: string
  email: string
  password: string
  role: 'admin' | 'staff' | 'student'
  faculty_id?: number | null
  phone?: string | null
}): Promise<{ message: string; data: ApiAdminUser }> {
  return apiRequest<{ message: string; data: ApiAdminUser }>('/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAdminUserApi(
  userId: number,
  payload: {
    name?: string
    email?: string
    password?: string
    role?: 'admin' | 'staff' | 'student'
    faculty_id?: number | null
    phone?: string | null
  },
): Promise<{ message: string; data: ApiAdminUser }> {
  return apiRequest<{ message: string; data: ApiAdminUser }>(`/admin/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteAdminUserApi(userId: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/admin/users/${userId}`, {
    method: 'DELETE',
  })
}

export function fetchAdminReportsApi(
  academicYear?: string,
): Promise<{ message: string; data: ApiUniversityReport }> {
  const query =
    academicYear && academicYear !== 'ALL'
      ? `?academic_year=${encodeURIComponent(academicYear)}`
      : ''
  return apiRequest<{ message: string; data: ApiUniversityReport }>(`/admin/reports${query}`, {
    method: 'GET',
  })
}

export function fetchAdminSettingsApi(): Promise<{
  message: string
  data: ApiSystemSettings
}> {
  return apiRequest<{ message: string; data: ApiSystemSettings }>('/admin/settings', {
    method: 'GET',
  })
}

export function updateAdminSettingsApi(
  payload: Partial<ApiSystemSettings>,
): Promise<{ message: string; data: ApiSystemSettings }> {
  return apiRequest<{ message: string; data: ApiSystemSettings }>('/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function fetchAdminAuditLogsApi(filters?: {
  action?: string
  search?: string
  page?: number
  per_page?: number
}): Promise<{ message: string; data: ApiAuditLog[]; meta: PaginationMeta }> {
  const params = new URLSearchParams()
  if (filters?.action && filters.action !== 'ALL') params.set('action', filters.action)
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<{ message: string; data: ApiAuditLog[]; meta: PaginationMeta }>(
    `/admin/audit-logs${query}`,
    {
      method: 'GET',
    },
  )
}
