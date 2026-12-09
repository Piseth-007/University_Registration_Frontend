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
