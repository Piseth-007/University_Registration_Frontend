<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import OfficerDocumentPreviewModal from '../components/officer-dashboard/OfficerDocumentPreviewModal.vue'
import PageSideBySide from '../components/common/PageSideBySide.vue'
import { navigateTo, useRoute } from '../router'
import { ApiError } from '../services/api'
import {
  decideApplicationApi,
  fetchAdminApplicationByIdApi,
  requestApplicationCorrectionApi,
  startApplicationReviewApi,
  type ApiAdminApplication,
  type ApiApplicationDocumentSummary,
} from '../services/officerApplicationService'
import {
  fetchAdminDocumentBlobApi,
  verifyAdminDocumentApi,
} from '../services/officerDocumentService'
import { triggerOfficerHeaderRefresh } from '../stores/officerPortal'

const { query } = useRoute()

const isLoading = ref(true)
const errorMessage = ref('')
const feedbackToast = ref('')
const isSubmittingAction = ref(false)
const application = ref<ApiAdminApplication | null>(null)

// Officer Decision state
const officerFeedback = ref('')
const correctionReason = ref('')
const requiredDocOrInfo = ref('')
const correctionDeadline = ref('')
const activeActionPanel = ref<'none' | 'correction' | 'reject'>('none')

// Inline Side-by-Side Document Verification state
const selectedDoc = ref<ApiApplicationDocumentSummary | null>(null)
const inlinePreviewUrl = ref<string | null>(null)
const inlinePreviewType = ref('')
const isLoadingPreview = ref(false)
const previewError = ref('')
const docReviewNote = ref('')
const docRejectionReason = ref('')
const flagAppOnDocReject = ref(false)
const docCorrectionDeadline = ref('')
const verifyingDoc = ref(false)
const fullscreenModalOpen = ref(false)

const applicationIdParam = computed<number | null>(() => {
  const params = new URLSearchParams(query.value)
  const raw = params.get('id')
  const parsed = raw ? Number(raw) : NaN
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
})

function revokeInlinePreview() {
  if (inlinePreviewUrl.value) {
    URL.revokeObjectURL(inlinePreviewUrl.value)
    inlinePreviewUrl.value = null
  }
}

onBeforeUnmount(() => {
  revokeInlinePreview()
})

async function loadInlinePreview(docId: number) {
  revokeInlinePreview()
  isLoadingPreview.value = true
  previewError.value = ''
  inlinePreviewType.value = ''
  try {
    const res = await fetchAdminDocumentBlobApi(docId)
    inlinePreviewType.value = res.contentType
    inlinePreviewUrl.value = URL.createObjectURL(res.blob)
  } catch (error) {
    previewError.value =
      error instanceof ApiError ? error.message : 'Unable to load document preview.'
  } finally {
    isLoadingPreview.value = false
  }
}

function selectDocument(doc: ApiApplicationDocumentSummary | null) {
  selectedDoc.value = doc
  docReviewNote.value = doc?.review_note || ''
  docRejectionReason.value = doc?.rejection_reason || ''
  flagAppOnDocReject.value = false
  docCorrectionDeadline.value = ''
  if (doc) {
    void loadInlinePreview(doc.id)
  } else {
    revokeInlinePreview()
  }
}

async function loadApplication(keepDocId?: number) {
  if (!applicationIdParam.value) {
    isLoading.value = false
    application.value = null
    errorMessage.value = 'No application ID was provided.'
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await fetchAdminApplicationByIdApi(applicationIdParam.value)
    application.value = res.data
    officerFeedback.value = res.data.officer_feedback || ''
    const docs = res.data.documents || []
    const targetDoc =
      (keepDocId ? docs.find((d) => d.id === keepDocId) : null) ||
      docs.find((d) => d.status === 'pending') ||
      docs[0] ||
      null
    selectDocument(targetDoc)
  } catch (error) {
    application.value = null
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to load application dossier.'
  } finally {
    isLoading.value = false
  }
}

watch(applicationIdParam, () => {
  void loadApplication()
})

onMounted(() => {
  void loadApplication()
})

const personal = computed(() => (application.value?.personal_info || {}) as Record<string, string | number | null | undefined>)
const academic = computed(() => (application.value?.academic_background || {}) as Record<string, string | number | null | undefined>)

const isFinalized = computed(
  () => application.value?.status === 'approved' || application.value?.status === 'rejected',
)

const fullAddress = computed(() => {
  const p = personal.value
  const parts = [
    p.current_address,
    p.village,
    p.commune_sangkat,
    p.district_khan,
    p.province_city,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : '—'
})

function showToast(msg: string) {
  feedbackToast.value = msg
  setTimeout(() => {
    if (feedbackToast.value === msg) feedbackToast.value = ''
  }, 4500)
}

function downloadInlineFile() {
  if (!inlinePreviewUrl.value || !selectedDoc.value) return
  const link = document.createElement('a')
  link.href = inlinePreviewUrl.value
  link.download = selectedDoc.value.original_name || 'document'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

async function handleVerifySelectedDocument(status: 'verified' | 'needs_replacement' | 'rejected') {
  if (!selectedDoc.value || verifyingDoc.value) return
  if (status !== 'verified' && !docRejectionReason.value.trim()) {
    errorMessage.value = 'Please enter a rejection or replacement reason for this document.'
    return
  }

  verifyingDoc.value = true
  errorMessage.value = ''
  const currentDocId = selectedDoc.value.id
  try {
    await verifyAdminDocumentApi(currentDocId, {
      status,
      review_note: docReviewNote.value.trim() || null,
      rejection_reason: status === 'verified' ? null : docRejectionReason.value.trim(),
      flag_application_for_correction: status === 'verified' ? false : flagAppOnDocReject.value,
      correction_deadline:
        status !== 'verified' && flagAppOnDocReject.value && docCorrectionDeadline.value
          ? docCorrectionDeadline.value
          : null,
    })
    await loadApplication(currentDocId)
    showToast(
      status === 'verified'
        ? 'Document verified successfully.'
        : status === 'needs_replacement'
          ? 'Document flagged for replacement.'
          : 'Document rejected.',
    )
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to update document verification status.'
  } finally {
    verifyingDoc.value = false
  }
}

async function handleStartReview() {
  if (!application.value || isSubmittingAction.value) return
  isSubmittingAction.value = true
  errorMessage.value = ''
  try {
    const res = await startApplicationReviewApi(application.value.id, officerFeedback.value.trim() || undefined)
    application.value = res.data
    showToast('Application marked as Under Review.')
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : 'Unable to start review.'
  } finally {
    isSubmittingAction.value = false
  }
}

async function handleRequestCorrection() {
  if (!application.value || isSubmittingAction.value) return
  if (!correctionReason.value.trim()) {
    errorMessage.value = 'Please enter a correction reason before sending.'
    return
  }
  isSubmittingAction.value = true
  errorMessage.value = ''
  try {
    const res = await requestApplicationCorrectionApi(application.value.id, {
      correction_reason: correctionReason.value.trim(),
      officer_feedback: officerFeedback.value.trim() || undefined,
      required_document_or_info: requiredDocOrInfo.value.trim() || undefined,
      correction_deadline: correctionDeadline.value || undefined,
    })
    application.value = res.data
    activeActionPanel.value = 'none'
    correctionReason.value = ''
    requiredDocOrInfo.value = ''
    correctionDeadline.value = ''
    showToast('Correction request sent to applicant.')
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : 'Unable to request correction.'
  } finally {
    isSubmittingAction.value = false
  }
}

async function handleDecision(decision: 'approved' | 'rejected') {
  if (!application.value || isSubmittingAction.value) return
  if (decision === 'rejected' && !officerFeedback.value.trim()) {
    errorMessage.value = 'Please provide officer feedback / reason for rejection.'
    return
  }
  isSubmittingAction.value = true
  errorMessage.value = ''
  try {
    const res = await decideApplicationApi(application.value.id, {
      decision,
      officer_feedback: officerFeedback.value.trim() || undefined,
    })
    application.value = res.data
    activeActionPanel.value = 'none'
    showToast(
      decision === 'approved'
        ? `Application approved! Exam code: ${res.data.exam_code || 'Assigned'}.`
        : 'Application marked as Rejected.',
    )
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : 'Unable to record decision.'
  } finally {
    isSubmittingAction.value = false
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'approved':
      return 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
    case 'under_review':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
    case 'need_correction':
      return 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
    case 'resubmitted':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
    case 'rejected':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
    default:
      return 'bg-[#FDF2F4] text-[#781D2B] border-[#F3D0D6]'
  }
}

function docDotClass(status: string): string {
  if (status === 'verified') return 'bg-[#16A34A]'
  if (status === 'pending') return 'bg-[#D97706]'
  return 'bg-[#DC2626]'
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Back Bar -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <button
        type="button"
        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E2E4E9] text-[13px] font-semibold text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B] cursor-pointer"
        @click="navigateTo('/officer-applications')"
      >
        ← Back to Applications Queue
      </button>

      <div v-if="feedbackToast" class="px-4 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[13px] font-semibold">
        {{ feedbackToast }}
      </div>
    </div>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px]"
    >
      {{ errorMessage }}
    </div>

    <div v-if="isLoading" class="bg-white rounded-2xl border border-[#E2E4E9] p-10 text-center text-[#6B7280] text-[13.5px]">
      Loading applicant dossier &amp; documents…
    </div>

    <template v-else-if="application">
      <!-- Application Header Summary -->
      <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="font-mono text-[13px] font-bold text-[#781D2B] bg-[#FDF2F4] px-3 py-1 rounded-lg">
                {{ application.reference_number }}
              </span>
              <span
                class="px-3 py-1 rounded-full text-[11.5px] font-semibold border"
                :class="statusBadgeClass(application.status)"
              >
                {{ application.status_label }}
              </span>
              <span
                v-if="application.exam_code"
                class="font-mono text-[12px] font-semibold text-[#166534] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-lg"
              >
                Exam Code: {{ application.exam_code }}
              </span>
            </div>
            <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-2">
              {{ personal.full_name_english || application.user?.name || 'Applicant' }}
            </h1>
            <p v-if="personal.full_name_khmer" class="khmer-title text-[14px] text-[#6B7280] mt-0.5">
              {{ personal.full_name_khmer }}
            </p>
            <p class="text-[13px] text-[#6B7280] mt-1">
              {{ application.faculty?.name || 'Unassigned Faculty' }} •
              {{ application.major?.name || 'Unassigned Major' }} •
              {{ application.degree_level || 'Bachelor' }} ({{ application.study_mode || 'Full-time' }})
            </p>
          </div>

          <div class="text-left lg:text-right text-[12.5px] text-[#6B7280] space-y-1">
            <p><span class="font-semibold text-[#252525]">Academic Year:</span> {{ application.academic_year }}</p>
            <p><span class="font-semibold text-[#252525]">Submitted:</span> {{ formatDate(application.submitted_at) }}</p>
            <p><span class="font-semibold text-[#252525]">Reviewer:</span> {{ application.reviewer?.name || 'Unassigned' }}</p>
          </div>
        </div>
      </section>

      <!-- Side-by-Side Split: Student Info (Left) + Live Document Verification & Decision (Right) -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <!-- LEFT 6 COLS: Student Personal, Academic, Payment & Timeline -->
        <div class="xl:col-span-6 space-y-6">
          <!-- Personal & Family Information -->
          <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
            <h2 class="text-[16px] font-bold text-[#252525] pb-3 border-b border-[#EBECEF]">
              1. Personal &amp; Family Information
            </h2>
            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 mt-4 text-[13px]">
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Email</dt>
                <dd class="font-medium text-[#252525] mt-0.5 break-all">{{ application.user?.email || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Phone Number</dt>
                <dd class="font-medium text-[#252525] mt-0.5">{{ personal.phone || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Gender</dt>
                <dd class="font-medium text-[#252525] mt-0.5 capitalize">{{ personal.gender || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Date of Birth</dt>
                <dd class="font-medium text-[#252525] mt-0.5">{{ personal.date_of_birth || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Nationality</dt>
                <dd class="font-medium text-[#252525] mt-0.5">{{ personal.nationality || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Place of Birth</dt>
                <dd class="font-medium text-[#252525] mt-0.5">{{ personal.place_of_birth || '—' }}</dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Current Address</dt>
                <dd class="font-medium text-[#252525] mt-0.5">{{ fullAddress }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Emergency Contact Phone</dt>
                <dd class="font-medium text-[#252525] mt-0.5">{{ personal.emergency_contact_phone || '—' }}</dd>
              </div>
              <div class="sm:col-span-2 pt-2 border-t border-[#F3F4F6]">
                <dt class="text-[11.5px] font-bold uppercase tracking-wider text-[#781D2B] mb-2">
                  Sibling Information
                </dt>
                <dd class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12.5px]">
                  <div class="rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2">
                    <span class="block text-[11px] text-[#6B7280]">Total</span>
                    <span class="font-semibold text-[#111827]">{{ personal.siblings_total ?? '—' }}</span>
                  </div>
                  <div class="rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2">
                    <span class="block text-[11px] text-[#6B7280]">Birth Order</span>
                    <span class="font-semibold text-[#111827]">{{ personal.birth_order ?? '—' }}</span>
                  </div>
                  <div class="rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2">
                    <span class="block text-[11px] text-[#6B7280]">Male</span>
                    <span class="font-semibold text-[#111827]">{{ personal.siblings_male ?? '—' }}</span>
                  </div>
                  <div class="rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2">
                    <span class="block text-[11px] text-[#6B7280]">Female</span>
                    <span class="font-semibold text-[#111827]">{{ personal.siblings_female ?? '—' }}</span>
                  </div>
                </dd>
              </div>
              <div class="sm:col-span-2 pt-2 border-t border-[#F3F4F6]">
                <dt class="text-[11.5px] font-bold uppercase tracking-wider text-[#781D2B] mb-2">
                  Father's Information
                </dt>
                <dd class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[12.5px]">
                  <div>
                    <span class="text-[#6B7280]">Name (Khmer / English):</span>
                    <span class="font-medium text-[#252525] ml-1">
                      {{ [personal.father_name_khmer, personal.father_full_name].filter(Boolean).join(' / ') || '—' }}
                    </span>
                  </div>
                  <div>
                    <span class="text-[#6B7280]">Status:</span>
                    <span class="font-medium text-[#252525] ml-1">{{ personal.father_status || '—' }}</span>
                  </div>
                  <div>
                    <span class="text-[#6B7280]">Date of Birth:</span>
                    <span class="font-medium text-[#252525] ml-1">{{ personal.father_date_of_birth || '—' }}</span>
                  </div>
                  <div>
                    <span class="text-[#6B7280]">Nationality / Ethnicity:</span>
                    <span class="font-medium text-[#252525] ml-1">
                      {{ [personal.father_nationality, personal.father_ethnicity].filter(Boolean).join(' / ') || '—' }}
                    </span>
                  </div>
                  <div class="sm:col-span-2">
                    <span class="text-[#6B7280]">Occupation:</span>
                    <span class="font-medium text-[#252525] ml-1">{{ personal.father_occupation || '—' }}</span>
                  </div>
                </dd>
              </div>
              <div class="sm:col-span-2 pt-2 border-t border-[#F3F4F6]">
                <dt class="text-[11.5px] font-bold uppercase tracking-wider text-[#781D2B] mb-2">
                  Mother's Information
                </dt>
                <dd class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[12.5px]">
                  <div>
                    <span class="text-[#6B7280]">Name (Khmer / English):</span>
                    <span class="font-medium text-[#252525] ml-1">
                      {{ [personal.mother_name_khmer, personal.mother_full_name].filter(Boolean).join(' / ') || '—' }}
                    </span>
                  </div>
                  <div>
                    <span class="text-[#6B7280]">Status:</span>
                    <span class="font-medium text-[#252525] ml-1">{{ personal.mother_status || '—' }}</span>
                  </div>
                  <div>
                    <span class="text-[#6B7280]">Date of Birth:</span>
                    <span class="font-medium text-[#252525] ml-1">{{ personal.mother_date_of_birth || '—' }}</span>
                  </div>
                  <div>
                    <span class="text-[#6B7280]">Nationality / Ethnicity:</span>
                    <span class="font-medium text-[#252525] ml-1">
                      {{ [personal.mother_nationality, personal.mother_ethnicity].filter(Boolean).join(' / ') || '—' }}
                    </span>
                  </div>
                  <div class="sm:col-span-2">
                    <span class="text-[#6B7280]">Occupation:</span>
                    <span class="font-medium text-[#252525] ml-1">{{ personal.mother_occupation || '—' }}</span>
                  </div>
                </dd>
              </div>
            </dl>
          </section>

          <!-- Academic Background -->
          <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
            <h2 class="text-[16px] font-bold text-[#252525] pb-3 border-b border-[#EBECEF]">
              2. Academic Background &amp; BacII Details
            </h2>
            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 mt-4 text-[13px]">
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">High School (Khmer)</dt>
                <dd class="khmer-title font-medium text-[#252525] mt-0.5">{{ academic.high_school_name_khmer || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Province / Graduation Year</dt>
                <dd class="font-medium text-[#252525] mt-0.5">
                  {{ academic.high_school_province_city || '—' }} • {{ academic.high_school_graduation_year || '—' }}
                </dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">BacII Grade &amp; Year</dt>
                <dd class="font-bold text-[#781D2B] mt-0.5">
                  Grade {{ academic.bacll_grade || '—' }} ({{ academic.bacll_year || '—' }})
                </dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Certificate Number</dt>
                <dd class="font-mono font-medium text-[#252525] mt-0.5">{{ academic.certificate_number || '—' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Exam Center &amp; Date</dt>
                <dd class="font-medium text-[#252525] mt-0.5">
                  {{ academic.examination_place || '—' }} • {{ academic.examination_date || '—' }}
                </dd>
              </div>
              <div v-if="academic.secondary_school_name_khmer">
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Secondary School</dt>
                <dd class="khmer-title font-medium text-[#252525] mt-0.5">
                  {{ academic.secondary_school_name_khmer }} ({{ academic.secondary_school_graduation_year || '—' }})
                </dd>
              </div>
            </dl>
          </section>

          <!-- Payment & Exam Assignment -->
          <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
            <h2 class="text-[16px] font-bold text-[#252525] pb-3 border-b border-[#EBECEF]">
              3. Payment &amp; Examination
            </h2>
            <dl class="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3.5 mt-4 text-[13px]">
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Payment Status</dt>
                <dd class="font-bold text-[#252525] mt-0.5 capitalize">{{ application.payment_status || 'pending' }}</dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Method &amp; Amount</dt>
                <dd class="font-medium text-[#252525] mt-0.5">
                  {{ application.payment_method || 'KHQR' }} •
                  {{ application.payment_amount != null ? `$${Number(application.payment_amount).toFixed(2)}` : '—' }}
                </dd>
              </div>
              <div>
                <dt class="text-[11.5px] font-semibold text-[#6B7280]">Transaction Ref</dt>
                <dd class="font-mono font-medium text-[#252525] mt-0.5">{{ application.payment_reference || '—' }}</dd>
              </div>
            </dl>

            <div
              v-if="application.examination_assignment"
              class="mt-4 pt-4 border-t border-[#EBECEF] bg-[#FAFAFB] rounded-xl p-4 text-[12.5px]"
            >
              <p class="font-bold text-[#781D2B]">
                Assigned Exam: {{ application.examination_assignment.examination?.name || 'Entrance Exam' }}
              </p>
              <p class="text-[#374151] mt-1">
                Date: {{ application.examination_assignment.examination?.exam_date || 'TBA' }} •
                Room: {{ application.examination_assignment.room_number || 'TBA' }} •
                Seat: {{ application.examination_assignment.seat_number || 'TBA' }}
              </p>
            </div>
          </section>

          <!-- Status Timeline -->
          <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
            <h2 class="text-[16px] font-bold text-[#252525] pb-3 border-b border-[#EBECEF]">
              4. Status &amp; Audit Timeline
            </h2>

            <div v-if="!application.status_histories || application.status_histories.length === 0" class="py-6 text-center text-[13px] text-[#6B7280]">
              No status transitions recorded yet.
            </div>

            <ol v-else class="mt-4 space-y-4 border-l-2 border-[#E2E4E9] ml-2 pl-5">
              <li
                v-for="item in application.status_histories"
                :key="item.id"
                class="relative text-[13px]"
              >
                <span class="w-2.5 h-2.5 rounded-full bg-[#781D2B] absolute -left-[26px] top-1.5"></span>
                <p class="font-bold text-[#252525]">{{ item.activity }}</p>
                <p class="text-[#374151] text-[12.5px] mt-0.5">{{ item.description }}</p>
                <p class="text-[11px] text-[#6B7280] mt-1">
                  {{ item.actor?.name || 'System' }} • {{ formatDate(item.created_at) }}
                </p>
              </li>
            </ol>
          </section>
        </div>

        <!-- RIGHT 6 COLS (Sticky): Side-by-Side Document Inspector + Officer Decision -->
        <aside class="xl:col-span-6 space-y-6 xl:sticky xl:top-20">
          <!-- Uploaded Documents Live Side-by-Side Verification -->
          <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBECEF]">
              <div>
                <h2 class="text-[16px] font-bold text-[#252525]">
                  Uploaded Documents ({{ application.documents?.length || 0 }})
                </h2>
                <p class="text-[12px] text-[#6B7280]">
                  Compare student documents side-by-side with their form info
                </p>
              </div>
              <div v-if="selectedDoc && inlinePreviewUrl" class="flex items-center gap-2">
                <button
                  type="button"
                  class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#252525] hover:bg-[#F5F6F8] cursor-pointer"
                  @click="fullscreenModalOpen = true"
                >
                  Expand
                </button>
                <button
                  type="button"
                  class="px-3 py-1.5 rounded-xl bg-[#781D2B] text-white text-[12px] font-semibold hover:bg-[#5E1621] cursor-pointer"
                  @click="downloadInlineFile"
                >
                  Download
                </button>
              </div>
            </div>

            <div
              v-if="!application.documents || application.documents.length === 0"
              class="py-10 text-center text-[13px] text-[#6B7280]"
            >
              No documents uploaded for this application.
            </div>

            <template v-else>
              <!-- Document Selector Pills -->
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="doc in application.documents"
                  :key="doc.id"
                  type="button"
                  class="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-semibold border transition-colors cursor-pointer"
                  :class="
                    selectedDoc?.id === doc.id
                      ? 'bg-[#781D2B] text-white border-[#781D2B]'
                      : 'bg-[#F5F6F8] text-[#252525] border-[#E2E4E9] hover:border-[#781D2B]'
                  "
                  @click="selectDocument(doc)"
                >
                  <span class="w-2 h-2 rounded-full shrink-0" :class="docDotClass(doc.status)"></span>
                  <span>{{ doc.type_label || doc.document_type }}</span>
                </button>
              </div>

              <!-- Live Inline Preview -->
              <PageSideBySide v-if="selectedDoc">
                <div
                  :key="selectedDoc.id"
                  class="rounded-2xl border border-[#E2E4E9] bg-[#F5F6F8] min-h-[260px] flex items-center justify-center p-3 overflow-hidden"
                >
                  <div v-if="isLoadingPreview" class="text-[13px] text-[#6B7280] py-12">
                    Loading secure preview…
                  </div>
                  <div v-else-if="previewError" class="text-[13px] text-[#991B1B] py-10 text-center">
                    {{ previewError }}
                  </div>
                  <img
                    v-else-if="inlinePreviewUrl && inlinePreviewType.startsWith('image/')"
                    :src="inlinePreviewUrl"
                    :alt="selectedDoc.original_name"
                    class="max-h-[340px] rounded-xl object-contain bg-white shadow-sm"
                  />
                  <iframe
                    v-else-if="inlinePreviewUrl && inlinePreviewType.includes('pdf')"
                    :src="inlinePreviewUrl"
                    :title="selectedDoc.original_name"
                    class="w-full h-[340px] rounded-xl bg-white"
                  ></iframe>
                  <div v-else class="text-center py-8 text-[13px] text-[#6B7280]">
                    {{ selectedDoc.original_name }}
                  </div>
                </div>
              </PageSideBySide>

              <!-- Document Verification Controls -->
              <div v-if="selectedDoc" class="space-y-3 pt-2 border-t border-[#EBECEF]">
                <div class="flex items-center justify-between text-[12px]">
                  <span class="text-[#6B7280] truncate">
                    File: <strong class="text-[#252525]">{{ selectedDoc.original_name }}</strong>
                    <span v-if="selectedDoc.formatted_file_size"> ({{ selectedDoc.formatted_file_size }})</span>
                  </span>
                  <span
                    class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize shrink-0"
                    :class="
                      selectedDoc.status === 'verified'
                        ? 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
                        : selectedDoc.status === 'pending'
                          ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
                          : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                    "
                  >
                    {{ selectedDoc.status_label || selectedDoc.status }}
                  </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    v-model="docReviewNote"
                    type="text"
                    placeholder="Review note (optional)"
                    class="h-9 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
                  />
                  <input
                    v-model="docRejectionReason"
                    type="text"
                    placeholder="Reason if flagging / rejecting"
                    class="h-9 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
                  />
                </div>

                <div class="flex flex-wrap items-center gap-3 text-[12px]">
                  <label class="inline-flex items-center gap-1.5 cursor-pointer text-[#374151]">
                    <input v-model="flagAppOnDocReject" type="checkbox" class="rounded border-[#D1D5DB]" />
                    <span>Also flag application as Need Correction</span>
                  </label>
                  <input
                    v-if="flagAppOnDocReject"
                    v-model="docCorrectionDeadline"
                    type="date"
                    class="h-8 px-2 rounded-lg border border-[#E2E4E9] text-[12px]"
                  />
                </div>

                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    :disabled="verifyingDoc || selectedDoc.status === 'verified'"
                    class="px-3.5 py-2 rounded-xl bg-[#166534] text-white text-[12.5px] font-semibold hover:bg-[#14532D] disabled:opacity-40 cursor-pointer"
                    @click="handleVerifySelectedDocument('verified')"
                  >
                    Verify Document
                  </button>
                  <button
                    type="button"
                    :disabled="verifyingDoc"
                    class="px-3.5 py-2 rounded-xl bg-[#D97706] text-white text-[12.5px] font-semibold hover:bg-[#B45309] disabled:opacity-40 cursor-pointer"
                    @click="handleVerifySelectedDocument('needs_replacement')"
                  >
                    Request Replacement
                  </button>
                  <button
                    type="button"
                    :disabled="verifyingDoc"
                    class="px-3.5 py-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12.5px] font-semibold hover:bg-[#FEE2E2] disabled:opacity-40 cursor-pointer"
                    @click="handleVerifySelectedDocument('rejected')"
                  >
                    Reject Doc
                  </button>
                </div>
              </div>
            </template>
          </section>

          <!-- Officer Final Review & Decision -->
          <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-4">
            <h2 class="text-[16px] font-bold text-[#252525]">Officer Review &amp; Final Decision</h2>

            <div
              v-if="isFinalized"
              class="p-4 rounded-xl border text-[12.5px]"
              :class="
                application.status === 'approved'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#166534]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              "
            >
              <p class="font-bold">Review Completed — {{ application.status_label }}</p>
              <p class="mt-1">Decided at: {{ formatDate(application.decided_at) }}</p>
              <p v-if="application.officer_feedback" class="mt-1">
                Feedback: {{ application.officer_feedback }}
              </p>
            </div>

            <template v-else>
              <div>
                <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
                  Officer Feedback / Decision Note
                </label>
                <textarea
                  v-model="officerFeedback"
                  rows="2"
                  placeholder="Add official note for the applicant or audit trail..."
                  class="w-full p-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
                ></textarea>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  v-if="application.status === 'submitted' || application.status === 'resubmitted'"
                  type="button"
                  :disabled="isSubmittingAction"
                  class="py-2.5 px-4 rounded-xl bg-[#252525] text-white text-[13px] font-semibold hover:bg-[#111827] disabled:opacity-50 cursor-pointer"
                  @click="handleStartReview"
                >
                  Mark Under Review
                </button>

                <button
                  type="button"
                  :disabled="isSubmittingAction"
                  class="py-2.5 px-4 rounded-xl bg-[#166534] text-white text-[13px] font-semibold hover:bg-[#14532D] disabled:opacity-50 cursor-pointer"
                  @click="handleDecision('approved')"
                >
                  Approve &amp; Issue Exam Code
                </button>

                <button
                  type="button"
                  :disabled="isSubmittingAction"
                  class="py-2.5 px-4 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-[13px] font-semibold hover:bg-[#FFEDD5] cursor-pointer"
                  @click="activeActionPanel = activeActionPanel === 'correction' ? 'none' : 'correction'"
                >
                  Request Correction
                </button>

                <button
                  type="button"
                  :disabled="isSubmittingAction"
                  class="py-2.5 px-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
                  @click="activeActionPanel = activeActionPanel === 'reject' ? 'none' : 'reject'"
                >
                  Reject Application
                </button>
              </div>

              <!-- Request Correction Sub-form -->
              <div
                v-if="activeActionPanel === 'correction'"
                class="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-3"
              >
                <p class="text-[12.5px] font-bold text-[#92400E]">Correction Request Details</p>
                <input
                  v-model="requiredDocOrInfo"
                  type="text"
                  placeholder="Required document or field (e.g. National ID Card)"
                  class="w-full h-9 px-3 rounded-lg bg-white border border-[#E2E4E9] text-[12.5px]"
                />
                <textarea
                  v-model="correctionReason"
                  rows="2"
                  placeholder="Explain clearly what the student needs to fix..."
                  class="w-full p-2.5 rounded-lg bg-white border border-[#E2E4E9] text-[12.5px]"
                ></textarea>
                <div>
                  <label class="block text-[11px] font-semibold text-[#92400E] mb-1">
                    Correction Deadline (optional)
                  </label>
                  <input
                    v-model="correctionDeadline"
                    type="date"
                    class="w-full h-9 px-3 rounded-lg bg-white border border-[#E2E4E9] text-[12.5px]"
                  />
                </div>
                <button
                  type="button"
                  :disabled="isSubmittingAction"
                  class="w-full py-2 rounded-lg bg-[#D97706] text-white text-[12.5px] font-semibold hover:bg-[#B45309] cursor-pointer"
                  @click="handleRequestCorrection"
                >
                  Send Correction Request
                </button>
              </div>

              <!-- Confirm Rejection Sub-form -->
              <div
                v-if="activeActionPanel === 'reject'"
                class="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-3"
              >
                <p class="text-[12.5px] font-bold text-[#991B1B]">Confirm Final Rejection</p>
                <p class="text-[12px] text-[#7F1D1D]">
                  Ensure the Officer Feedback box above explains why this application is not eligible.
                </p>
                <button
                  type="button"
                  :disabled="isSubmittingAction"
                  class="w-full py-2 rounded-lg bg-[#991B1B] text-white text-[12.5px] font-semibold hover:bg-[#7F1D1D] cursor-pointer"
                  @click="handleDecision('rejected')"
                >
                  Confirm Final Rejection
                </button>
              </div>
            </template>
          </section>
        </aside>
      </div>
    </template>

    <OfficerDocumentPreviewModal
      :open="fullscreenModalOpen"
      :document-id="selectedDoc?.id ?? null"
      :title="selectedDoc?.type_label || 'Document Preview'"
      :file-name="selectedDoc?.original_name || 'document'"
      @close="fullscreenModalOpen = false"
    />
  </div>
</template>
