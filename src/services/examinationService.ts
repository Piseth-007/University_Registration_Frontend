import { apiRequest } from './api'
import type { PaginationMeta } from './notificationService'

export interface ApiPublicExamResult {
  id: number
  reference_number: string
  applicant_name: string | null
  applicant_name_khmer: string | null
  academic_year: string | null
  examination_name: string | null
  faculty: { id: number; name: string; slug: string } | null
  major: { id: number; name: string; slug: string } | null
  total_score: number | null
  max_total_score: number | null
  percentage: number | null
  overall_grade: string | null
  result_status: 'pending' | 'accepted' | 'not_accepted' | string
  result_status_label: string
  published_at: string | null
}

export interface ApiStudentExaminationData {
  scheduled: boolean
  status: string
  status_label: string
  attendance_status?: string
  exam_code?: string | null
  application_reference_number: string
  schedule: {
    examination_id: number
    examination_name: string
    academic_year: string
    exam_date: string | null
    start_time: string
    end_time: string
    session_name: string
    center_name: string
    building: string
    room_number: string
    seat_number: string
    center_address: string | null
  } | null
  admission_card: {
    student_name: string | null
    student_name_khmer: string | null
    exam_code?: string | null
    application_reference_number: string
    examination_center: string
    exam_date: string | null
    start_time: string
    end_time: string
    building: string
    room_number: string
    seat_number: string
    faculty_name: string | null
    major_name: string | null
    degree_level: string | null
    academic_year: string
  } | null
}

export interface ApiExaminationScoreRow {
  subject_name: string
  subject_name_khmer?: string | null
  obtained_score: number
  maximum_score: number
  grade?: string
}

export interface ApiStudentExaminationResultData {
  results_available: boolean
  application_reference_number: string
  examination_name?: string
  academic_year?: string
  published_at?: string | null
  faculty?: { id: number; name: string; slug: string } | null
  major?: { id: number; name: string; slug: string } | null
  result_status: 'pending' | 'accepted' | 'not_accepted' | string
  result_status_label: string
  scores: ApiExaminationScoreRow[]
  summary: {
    total_score: number | null
    max_total_score: number | null
    percentage: number | null
    overall_grade: string | null
    remarks: string | null
  } | null
}

export interface PublicResultsFilterParams {
  reference_number?: string
  search?: string
  academic_year?: string
  faculty_id?: string | number
  major_id?: string | number
  result_status?: string
  page?: number
  per_page?: number
}

export function fetchPublicResultsApi(
  filters?: PublicResultsFilterParams,
): Promise<{
  message: string
  data: ApiPublicExamResult[]
  meta: PaginationMeta
}> {
  const params = new URLSearchParams()
  if (filters?.reference_number?.trim()) {
    params.set('reference_number', filters.reference_number.trim())
  }
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.academic_year && filters.academic_year !== 'ALL') {
    params.set('academic_year', filters.academic_year)
  }
  if (filters?.faculty_id && filters.faculty_id !== 'ALL') {
    params.set('faculty_id', String(filters.faculty_id))
  }
  if (filters?.major_id && filters.major_id !== 'ALL') {
    params.set('major_id', String(filters.major_id))
  }
  if (filters?.result_status && filters.result_status !== 'ALL') {
    params.set('result_status', filters.result_status)
  }
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<{
    message: string
    data: ApiPublicExamResult[]
    meta: PaginationMeta
  }>(`/results${query}`, {
    method: 'GET',
    skipAuth: true,
  })
}

export function fetchCurrentStudentApplicationApi(): Promise<{
  message: string
  data: { id: number; reference_number: string; status: string }
}> {
  return apiRequest<{
    message: string
    data: { id: number; reference_number: string; status: string }
  }>('/applications/current', {
    method: 'GET',
  })
}

export function fetchStudentExaminationApi(
  applicationId: number,
): Promise<{ message: string; data: ApiStudentExaminationData }> {
  return apiRequest<{ message: string; data: ApiStudentExaminationData }>(
    `/applications/${applicationId}/examination`,
    {
      method: 'GET',
    },
  )
}

export function fetchStudentExaminationResultApi(
  applicationId: number,
): Promise<{ message: string; data: ApiStudentExaminationResultData }> {
  return apiRequest<{ message: string; data: ApiStudentExaminationResultData }>(
    `/applications/${applicationId}/examination-result`,
    {
      method: 'GET',
    },
  )
}

/* --- Staff / Admin Examination Management APIs --- */

export interface ApiAdminExaminationAssignment {
  id: number
  examination_id: number
  application_id: number
  room_number: string | null
  seat_number: string
  attendance_status: 'assigned' | 'present' | 'absent' | string
  scores: ApiExaminationScoreRow[] | null
  total_score: number | null
  max_total_score: number | null
  percentage: number | null
  overall_grade: string | null
  result_status: 'pending' | 'accepted' | 'not_accepted' | string
  result_status_label?: string
  remarks: string | null
  graded_at: string | null
  published_at: string | null
  grader?: { id: number; name: string } | null
  application?: {
    id: number
    user_id: number
    reference_number: string
    status: string
    faculty_id: number | null
    major_id: number | null
    user?: { id: number; name: string; email: string } | null
    personal_info?: {
      full_name_english: string | null
      full_name_khmer: string | null
    } | null
  } | null
}

export interface ApiAdminExamination {
  id: number
  academic_year: string
  faculty_id: number | null
  major_id: number | null
  name: string
  exam_date: string | null
  start_time: string
  end_time: string
  session_name: string | null
  center_name: string
  building: string
  room_number: string
  center_address: string | null
  status: 'scheduled' | 'in_progress' | 'completed' | 'results_published' | string
  status_label?: string
  published_at: string | null
  assignments_count?: number
  graded_count?: number
  accepted_count?: number
  not_accepted_count?: number
  faculty?: { id: number; name: string; slug: string } | null
  major?: { id: number; name: string; slug: string } | null
  creator?: { id: number; name: string } | null
  assignments?: ApiAdminExaminationAssignment[]
}

export interface AdminExaminationPayload {
  academic_year: string
  faculty_id?: number | null
  major_id?: number | null
  name: string
  exam_date: string
  start_time: string
  end_time: string
  session_name?: string
  center_name: string
  building: string
  room_number: string
  center_address?: string | null
  status?: string
}

export function fetchAdminExaminationsApi(filters?: {
  academic_year?: string
  status?: string
  faculty_id?: string | number
  page?: number
  per_page?: number
}): Promise<{
  message: string
  data: ApiAdminExamination[]
  meta: PaginationMeta
}> {
  const params = new URLSearchParams()
  if (filters?.academic_year && filters.academic_year !== 'ALL') {
    params.set('academic_year', filters.academic_year)
  }
  if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status)
  if (filters?.faculty_id && filters.faculty_id !== 'ALL') {
    params.set('faculty_id', String(filters.faculty_id))
  }
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))
  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest(`/admin/examinations${query}`, { method: 'GET' })
}

export function fetchAdminExaminationByIdApi(
  examinationId: number,
  options?: { include_assignments?: boolean; signal?: AbortSignal },
): Promise<{ message: string; data: ApiAdminExamination }> {
  const query = options?.include_assignments ? '?include_assignments=1' : ''
  return apiRequest(`/admin/examinations/${examinationId}${query}`, {
    method: 'GET',
    signal: options?.signal,
  })
}

export function fetchAdminExaminationAssignmentsApi(
  examinationId: number,
  filters?: {
    search?: string
    result_status?: string
    attendance_status?: string
    page?: number
    per_page?: number
    signal?: AbortSignal
  },
): Promise<{
  message: string
  data: ApiAdminExaminationAssignment[]
  meta: PaginationMeta
}> {
  const params = new URLSearchParams()
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.result_status && filters.result_status !== 'ALL') {
    params.set('result_status', filters.result_status)
  }
  if (filters?.attendance_status && filters.attendance_status !== 'ALL') {
    params.set('attendance_status', filters.attendance_status)
  }
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest(`/admin/examinations/${examinationId}/assignments${query}`, {
    method: 'GET',
    signal: filters?.signal,
  })
}

export function createAdminExaminationApi(
  payload: AdminExaminationPayload,
): Promise<{ message: string; data: ApiAdminExamination }> {
  return apiRequest('/admin/examinations', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAdminExaminationApi(
  examinationId: number,
  payload: Partial<AdminExaminationPayload>,
): Promise<{ message: string; data: ApiAdminExamination }> {
  return apiRequest(`/admin/examinations/${examinationId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteAdminExaminationApi(
  examinationId: number,
): Promise<{ message: string }> {
  return apiRequest(`/admin/examinations/${examinationId}`, {
    method: 'DELETE',
  })
}

export function assignExaminationApplicantsApi(
  examinationId: number,
  assignments: Array<{
    application_id: number
    seat_number: string
    room_number?: string | null
  }>,
): Promise<{ message: string; data: ApiAdminExamination }> {
  return apiRequest(`/admin/examinations/${examinationId}/assign`, {
    method: 'POST',
    body: JSON.stringify({ assignments }),
  })
}

export function recordExaminationScoresApi(
  assignmentId: number,
  payload: {
    attendance_status?: 'assigned' | 'present' | 'absent'
    scores: Array<{
      subject_name: string
      subject_name_khmer?: string | null
      obtained_score: number
      maximum_score: number
      grade?: string | null
    }>
    result_status: 'pending' | 'accepted' | 'not_accepted'
    overall_grade?: string | null
    remarks?: string | null
  },
): Promise<{ message: string; data: ApiAdminExaminationAssignment }> {
  return apiRequest(`/admin/examination-assignments/${assignmentId}/scores`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function publishExaminationResultsApi(
  examinationId: number,
): Promise<{ message: string; data: ApiAdminExamination }> {
  return apiRequest(`/admin/examinations/${examinationId}/publish-results`, {
    method: 'POST',
  })
}
