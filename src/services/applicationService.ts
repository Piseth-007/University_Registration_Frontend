import { API_BASE_URL, ApiError, apiRequest } from './api'

export interface ApiPersonalInfo {
  full_name_khmer: string | null
  full_name_english: string | null
  gender: string | null
  date_of_birth: string | null
  nationality: string | null
  place_of_birth: string | null
  email: string | null
  phone: string | null
  current_address: string | null
  province_city: string | null
  district_khan: string | null
  commune_sangkat: string | null
  village: string | null
  siblings_total: number | null
  birth_order: number | null
  siblings_male: number | null
  siblings_female: number | null
  father_name_khmer: string | null
  father_full_name: string | null
  father_status: 'Alive' | 'Deceased' | string | null
  father_date_of_birth: string | null
  father_nationality: string | null
  father_ethnicity: string | null
  father_occupation: string | null
  mother_name_khmer: string | null
  mother_full_name: string | null
  mother_status: 'Alive' | 'Deceased' | string | null
  mother_date_of_birth: string | null
  mother_nationality: string | null
  mother_ethnicity: string | null
  mother_occupation: string | null
  emergency_contact_phone: string | null
}

export interface ApiAcademicBackground {
  high_school_name_khmer: string | null
  high_school_graduation_year: string | null
  high_school_province_city: string | null
  secondary_school_name: string | null
  secondary_school_graduation_year: string | null
  secondary_school_province_city: string | null
  primary_school_name: string | null
  primary_school_graduation_year: string | null
  primary_school_province_city: string | null
  bacll_grade: string | null
  bacll_year: string | null
  examination_place: string | null
  examination_date: string | null
  certificate_number: string | null
}

export interface ApiApplicationProgress {
  personal_info_completed: boolean
  academic_background_completed: boolean
  program_selection_completed: boolean
  documents_completed: boolean
  payment_completed?: boolean
  payment_receipt_uploaded?: boolean
  uploaded_required_documents_count: number
  required_documents_count: number
  submitted: boolean
  ready_to_submit: boolean
  completed_steps: number
  total_steps: number
  completion_percentage: number
}

export interface ApiPaymentReceiptSummary {
  id: number
  original_name: string
  status: string
  status_label: string
  formatted_file_size: string
  rejection_reason: string | null
  uploaded_at: string | null
}

export interface ApiStudentApplication {
  id: number
  user_id: number
  reference_number: string
  exam_code?: string | null
  academic_year: string
  status: string
  status_label: string
  faculty_id: number | null
  major_id: number | null
  degree_level: string | null
  study_mode: string | null
  payment_method?: string | null
  payment_reference?: string | null
  payment_amount?: number | null
  payment_status?: 'unpaid' | 'submitted' | 'verified' | 'rejected' | string
  payment_submitted_at?: string | null
  payment_receipt?: ApiPaymentReceiptSummary | null
  declaration_accepted: boolean
  submitted_at: string | null
  officer_feedback: string | null
  correction_reason: string | null
  required_document_or_info: string | null
  correction_deadline: string | null
  faculty?: { id: number; name: string; slug: string; short_name?: string } | null
  major?: { id: number; name: string; slug: string; degree_level?: string; study_modes?: string[] | null } | null
  personal_info?: ApiPersonalInfo | null
  academic_background?: ApiAcademicBackground | null
  progress?: ApiApplicationProgress
  timeline?: Array<{
    step_number: number
    key: string
    title: string
    description: string
    state: string
    date: string | null
  }>
}

export interface ApiApplicationDocumentSlot {
  document_type: string
  title?: string
  label: string
  required: boolean
  accepted_mimes?: string[]
  accepted_formats: string[]
  max_size_kb?: number
  max_size_mb: number
  uploaded: boolean
  status?: string
  status_label?: string
  document: {
    id: number
    document_type: string
    original_name: string
    status: string
    status_label: string
    formatted_file_size: string
    review_note: string | null
    rejection_reason: string | null
    uploaded_at: string | null
  } | null
}

export interface ApiApplicationStatusData {
  summary: {
    application_id: number
    reference_number: string
    applicant_name: string
    academic_year: string
    selected_faculty: string | null
    selected_major: string | null
    submission_date: string | null
    current_status: string
    status_label: string
  }
  progress: ApiApplicationProgress
  timeline: Array<{
    step_number: number
    key: string
    title: string
    description: string
    state: string
    date: string | null
  }>
  officer_feedback: {
    has_correction_request: boolean
    feedback_message: string | null
    correction_reason: string | null
    required_document_or_info: string | null
    correction_deadline: string | null
    no_feedback_message: string
  }
  history_logs: Array<{
    id: number
    from_status: string | null
    to_status: string
    activity: string
    description: string
    updated_by: string
    created_at: string | null
  }>
}

export function fetchMyApplicationsApi(): Promise<{
  message: string
  data: ApiStudentApplication[]
}> {
  return apiRequest<{ message: string; data: ApiStudentApplication[] }>('/applications', {
    method: 'GET',
  })
}

export function fetchApplicationByIdApi(applicationId: number): Promise<{
  message: string
  data: ApiStudentApplication
}> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>(
    `/applications/${applicationId}`,
    {
      method: 'GET',
    },
  )
}

export function fetchCurrentApplicationApi(): Promise<{
  message: string
  data: ApiStudentApplication
}> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>('/applications/current', {
    method: 'GET',
  })
}

export function createApplicationDraftApi(
  academicYear?: string,
  copyFromApplicationId?: number,
): Promise<{ message: string; copied_from_previous?: boolean; data: ApiStudentApplication }> {
  const body: Record<string, string | number> = {}
  if (academicYear) body.academic_year = academicYear
  if (copyFromApplicationId) body.copy_from_application_id = copyFromApplicationId
  return apiRequest<{
    message: string
    copied_from_previous?: boolean
    data: ApiStudentApplication
  }>('/applications', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function getOrCreateCurrentApplicationApi(): Promise<ApiStudentApplication> {
  try {
    const res = await fetchCurrentApplicationApi()
    return res.data
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      const created = await createApplicationDraftApi()
      return created.data
    }
    throw error
  }
}

export function updatePersonalInfoApi(
  applicationId: number,
  payload: Partial<ApiPersonalInfo> & { save_as_draft?: boolean },
): Promise<{ message: string; data: ApiStudentApplication }> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>(
    `/applications/${applicationId}/personal-info`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  )
}

export function updateAcademicBackgroundApi(
  applicationId: number,
  payload: Partial<ApiAcademicBackground> & { save_as_draft?: boolean },
): Promise<{ message: string; data: ApiStudentApplication }> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>(
    `/applications/${applicationId}/academic-background`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  )
}

export function updateProgramSelectionApi(
  applicationId: number,
  payload: {
    faculty_id: number
    major_id: number
    degree_level?: string | null
    study_mode?: string | null
  },
): Promise<{ message: string; data: ApiStudentApplication }> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>(
    `/applications/${applicationId}/program`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  )
}

export interface ApiBakongKhqrPayload {
  qr_string: string
  md5: string
  currency: 'USD' | 'KHR'
  amount: number
  fee_usd: number
  fee_khr: number
  formatted_amount: string
  merchant_name: string
  merchant_city: string
  bakong_account_id: string
  bill_number: string
  ttl_seconds: number
  expires_at: string
  bakong_live_enabled: boolean
}

export function updateApplicationPaymentApi(
  applicationId: number,
  payload: {
    payment_method: 'bakong_khqr' | 'aba_khqr' | 'acleda_khqr' | 'wing' | 'bank_transfer'
    payment_reference: string
    payment_amount?: number
  },
): Promise<{ message: string; data: ApiStudentApplication }> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>(
    `/applications/${applicationId}/payment`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  )
}

export function fetchApplicationKhqrApi(
  applicationId: number,
  currency: 'USD' | 'KHR' = 'USD',
): Promise<{ message: string; data: ApiBakongKhqrPayload }> {
  return apiRequest<{ message: string; data: ApiBakongKhqrPayload }>(
    `/applications/${applicationId}/khqr?currency=${currency}`,
    {
      method: 'GET',
    },
  )
}

export function verifyApplicationKhqrApi(
  applicationId: number,
  md5: string,
): Promise<{
  message: string
  data: {
    paid: boolean
    live_checked: boolean
    transaction_hash: string | null
    amount: number | null
    currency: string | null
    message: string
    application: ApiStudentApplication | null
  }
}> {
  return apiRequest(`/applications/${applicationId}/khqr/verify`, {
    method: 'POST',
    body: JSON.stringify({ md5 }),
  })
}

export function submitApplicationApi(
  applicationId: number,
  declarationAccepted = true,
  requirePayment = false,
): Promise<{ message: string; data: ApiStudentApplication }> {
  return apiRequest<{ message: string; data: ApiStudentApplication }>(
    `/applications/${applicationId}/submit`,
    {
      method: 'POST',
      body: JSON.stringify({
        declaration_accepted: declarationAccepted,
        ...(requirePayment ? { require_payment: true } : {}),
      }),
    },
  )
}

export function fetchApplicationStatusApi(
  applicationId: number,
): Promise<{ message: string; data: ApiApplicationStatusData }> {
  return apiRequest<{ message: string; data: ApiApplicationStatusData }>(
    `/applications/${applicationId}/status`,
    {
      method: 'GET',
    },
  )
}

export function fetchApplicationDocumentsApi(applicationId: number): Promise<{
  message: string
  data: {
    application_id: number
    reference_number: string
    slots: ApiApplicationDocumentSlot[]
    progress: ApiApplicationProgress
  }
}> {
  return apiRequest(`/applications/${applicationId}/documents`, {
    method: 'GET',
  })
}

export function uploadApplicationDocumentApi(
  applicationId: number,
  documentType: string,
  file: File,
): Promise<{
  message: string
  data: {
    id: number
    document_type: string
    original_name: string
    status: string
    status_label: string
    formatted_file_size: string
  }
  progress: ApiApplicationProgress
}> {
  const formData = new FormData()
  formData.append('document_type', documentType)
  formData.append('file', file)

  return apiRequest(`/applications/${applicationId}/documents`, {
    method: 'POST',
    body: formData,
  })
}

export function deleteApplicationDocumentApi(
  applicationId: number,
  documentId: number,
): Promise<{ message: string; progress: ApiApplicationProgress }> {
  return apiRequest(`/applications/${applicationId}/documents/${documentId}`, {
    method: 'DELETE',
  })
}

export function getStudentDocumentDownloadUrl(applicationId: number, documentId: number): string {
  return `${API_BASE_URL}/applications/${applicationId}/documents/${documentId}/download`
}
