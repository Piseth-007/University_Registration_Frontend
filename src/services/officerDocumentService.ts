import { API_BASE_URL, apiRequest } from './api'
import type { PaginationMeta } from './notificationService'

export interface ApiAdminDocument {
  id: number
  application_id: number
  document_type: string
  type_label: string
  original_name: string
  mime_type: string
  file_size: number
  formatted_file_size: string
  status: 'pending' | 'verified' | 'rejected' | 'needs_replacement' | string
  status_label: string
  review_note: string | null
  rejection_reason: string | null
  uploaded_at: string | null
  verified_at: string | null
  verifier?: { id: number; name: string } | null
  application?: {
    id: number
    user_id: number
    reference_number: string
    academic_year: string
    status: string
    user?: { id: number; name: string; email: string } | null
    personal_info?: {
      full_name_english: string | null
      full_name_khmer: string | null
    } | null
    faculty?: { id: number; name: string; slug: string } | null
    major?: { id: number; name: string; slug: string } | null
  } | null
}

export interface AdminDocumentListResponse {
  message: string
  summary: {
    total: number
    pending: number
    verified: number
    rejected: number
    needs_replacement: number
  }
  data: ApiAdminDocument[]
  meta: PaginationMeta
}

export function fetchAdminDocumentsApi(filters?: {
  status?: string
  document_type?: string
  faculty_id?: string | number
  application_id?: number
  search?: string
  page?: number
  per_page?: number
}): Promise<AdminDocumentListResponse> {
  const params = new URLSearchParams()
  if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status)
  if (filters?.document_type && filters.document_type !== 'ALL') {
    params.set('document_type', filters.document_type)
  }
  if (filters?.faculty_id && filters.faculty_id !== 'ALL') {
    params.set('faculty_id', String(filters.faculty_id))
  }
  if (filters?.application_id) {
    params.set('application_id', String(filters.application_id))
  }
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<AdminDocumentListResponse>(`/admin/documents${query}`, {
    method: 'GET',
  })
}

export function verifyAdminDocumentApi(
  documentId: number,
  payload: {
    status: 'verified' | 'rejected' | 'needs_replacement'
    review_note?: string | null
    rejection_reason?: string | null
    flag_application_for_correction?: boolean
    correction_deadline?: string | null
  },
): Promise<{ message: string; data: ApiAdminDocument }> {
  return apiRequest<{ message: string; data: ApiAdminDocument }>(
    `/admin/documents/${documentId}/verify`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  )
}

export function getAdminDocumentDownloadUrl(documentId: number): string {
  return `${API_BASE_URL}/admin/documents/${documentId}/download`
}
