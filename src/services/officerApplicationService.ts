import { apiRequest } from './api'
import type { PaginationMeta } from './notificationService'

export interface ApiApplicationDocumentSummary {
  id: number
  document_type: string
  type_label?: string
  original_name: string
  status: string
  status_label?: string
  formatted_file_size?: string
  review_note: string | null
  rejection_reason: string | null
  uploaded_at: string | null
  verified_at: string | null
}

export interface ApiAdminApplication {
  id: number
  user_id: number
  reference_number: string
  exam_code?: string | null
  academic_year: string
  status:
    | 'draft'
    | 'submitted'
    | 'under_review'
    | 'need_correction'
    | 'resubmitted'
    | 'approved'
    | 'rejected'
    | string
  status_label: string
  faculty_id: number | null
  major_id: number | null
  degree_level: string | null
  study_mode: string | null
  payment_method?: string | null
  payment_reference?: string | null
  payment_amount?: number | null
  payment_status?: string | null
  payment_submitted_at?: string | null
  submitted_at: string | null
  reviewed_by: number | null
  reviewed_at: string | null
  decided_at: string | null
  officer_feedback: string | null
  correction_reason: string | null
  required_document_or_info: string | null
  correction_deadline: string | null
  created_at: string | null
  updated_at: string | null
  user?: { id: number; name: string; email: string } | null
  faculty?: { id: number; name: string; slug: string } | null
  major?: { id: number; name: string; slug: string } | null
  reviewer?: { id: number; name: string } | null
  personal_info?: Record<string, unknown> | null
  academic_background?: Record<string, unknown> | null
  documents?: ApiApplicationDocumentSummary[]
  documents_count?: number
  examination_assignment?: {
    id: number
    examination_id: number
    room_number: string | null
    seat_number: string | null
    attendance_status: string | null
    total_score: number | null
    max_total_score: number | null
    percentage: number | null
    overall_grade: string | null
    result_status: string | null
    examination?: {
      id: number
      name: string
      exam_date: string | null
      start_time: string | null
      end_time: string | null
      center_name: string | null
      building: string | null
    } | null
  } | null
  status_histories?: Array<{
    id: number
    from_status: string | null
    to_status: string
    activity: string
    description: string
    updated_by: number | null
    actor?: { id: number; name: string } | null
    created_at: string | null
  }>
  progress?: {
    completed_steps: number
    total_steps: number
    completion_percentage: number
    ready_to_submit: boolean
  }
}

export interface OfficerDashboardData {
  scoped_faculty_id: number | null
  applications: {
    total: number
    draft: number
    submitted: number
    under_review: number
    need_correction: number
    resubmitted: number
    approved: number
    rejected: number
    pending_review: number
  }
  documents: {
    total: number
    pending: number
    verified: number
    rejected: number
    needs_replacement: number
  }
  recent_applications: Array<{
    id: number
    reference_number: string
    academic_year: string
    status: string
    status_label: string
    applicant_name: string | null
    applicant_email: string | null
    faculty: { id: number; name: string; slug: string } | null
    major: { id: number; name: string; slug: string } | null
    reviewer: { id: number; name: string } | null
    submitted_at: string | null
    updated_at: string | null
  }>
  monthly_submissions?: Array<{
    month: string
    year_month: string
    count: number
  }>
  major_breakdown?: Array<{
    major_id: number | null
    major_name: string
    count: number
  }>
  recent_activities?: Array<{
    id: number
    activity: string
    description: string
    reference_number: string | null
    actor_name: string
    created_at: string | null
  }>
  open_support_tickets?: number
  unread_notifications?: number
}

export interface AdminApplicationListResponse {
  message: string
  summary?: {
    total: number
    draft: number
    submitted: number
    under_review: number
    need_correction: number
    resubmitted: number
    approved: number
    rejected: number
  }
  data: ApiAdminApplication[]
  meta: PaginationMeta
}

export interface AdminApplicationFilterParams {
  status?: string
  payment_status?: string
  faculty_id?: string | number
  major_id?: string | number
  academic_year?: string
  search?: string
  sort?: 'newest' | 'oldest'
  page?: number
  per_page?: number
  include_summary?: boolean
  signal?: AbortSignal
}

const DASHBOARD_CACHE_TTL_MS = 15_000
const dashboardCache = new Map<
  string,
  { data: { message: string; data: OfficerDashboardData }; expiresAt: number }
>()
const dashboardInFlight = new Map<string, Promise<{ message: string; data: OfficerDashboardData }>>()

export function clearOfficerDashboardCache(): void {
  dashboardCache.clear()
  dashboardInFlight.clear()
}

export function fetchOfficerDashboardApi(
  academicYear?: string,
  forceRefresh = false,
): Promise<{ message: string; data: OfficerDashboardData }> {
  const query =
    academicYear && academicYear !== 'ALL'
      ? `?academic_year=${encodeURIComponent(academicYear)}`
      : ''

  if (!forceRefresh) {
    const cached = dashboardCache.get(query)
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.data)
    }
    const pending = dashboardInFlight.get(query)
    if (pending) {
      return pending
    }
  }

  const request = apiRequest<{ message: string; data: OfficerDashboardData }>(
    `/admin/dashboard${query}`,
    {
      method: 'GET',
    },
  )
    .then((response) => {
      dashboardCache.set(query, {
        data: response,
        expiresAt: Date.now() + DASHBOARD_CACHE_TTL_MS,
      })
      return response
    })
    .finally(() => {
      dashboardInFlight.delete(query)
    })

  dashboardInFlight.set(query, request)
  return request
}

export function fetchAdminApplicationsApi(
  filters?: AdminApplicationFilterParams,
): Promise<AdminApplicationListResponse> {
  const params = new URLSearchParams()
  if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status)
  if (filters?.payment_status && filters.payment_status !== 'ALL') {
    params.set('payment_status', filters.payment_status)
  }
  if (filters?.faculty_id && filters.faculty_id !== 'ALL') {
    params.set('faculty_id', String(filters.faculty_id))
  }
  if (filters?.major_id && filters.major_id !== 'ALL') {
    params.set('major_id', String(filters.major_id))
  }
  if (filters?.academic_year && filters.academic_year !== 'ALL') {
    params.set('academic_year', filters.academic_year)
  }
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.sort) params.set('sort', filters.sort)
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))
  if (filters?.include_summary === false) params.set('include_summary', '0')

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<AdminApplicationListResponse>(`/admin/applications${query}`, {
    method: 'GET',
    signal: filters?.signal,
  })
}

export function fetchAdminApplicationByIdApi(
  applicationId: number,
): Promise<{ message: string; data: ApiAdminApplication }> {
  return apiRequest<{ message: string; data: ApiAdminApplication }>(
    `/admin/applications/${applicationId}`,
    {
      method: 'GET',
    },
  )
}

export function startApplicationReviewApi(
  applicationId: number,
  officerFeedback?: string,
): Promise<{ message: string; data: ApiAdminApplication }> {
  return apiRequest<{ message: string; data: ApiAdminApplication }>(
    `/admin/applications/${applicationId}/review`,
    {
      method: 'PATCH',
      body: JSON.stringify({ officer_feedback: officerFeedback || null }),
    },
  )
}

export function requestApplicationCorrectionApi(
  applicationId: number,
  payload: {
    correction_reason: string
    officer_feedback?: string
    required_document_or_info?: string
    correction_deadline?: string
  },
): Promise<{ message: string; data: ApiAdminApplication }> {
  return apiRequest<{ message: string; data: ApiAdminApplication }>(
    `/admin/applications/${applicationId}/request-correction`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
}

export function decideApplicationApi(
  applicationId: number,
  payload: {
    decision: 'approved' | 'rejected'
    officer_feedback?: string
  },
): Promise<{ message: string; data: ApiAdminApplication }> {
  return apiRequest<{ message: string; data: ApiAdminApplication }>(
    `/admin/applications/${applicationId}/decision`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
}
