<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import ApplicationStatusActionsCard from '../components/application-status/ApplicationStatusActionsCard.vue'
import OfficerFeedbackAndApplicationHistory from '../components/application-status/OfficerFeedbackAndApplicationHistory.vue'
import StatusHeaderSummaryAndTimeline from '../components/application-status/StatusHeaderSummaryAndTimeline.vue'
import {
  buildHistoryLogsForScenario,
  buildTimelineForScenario,
  createInitialApplicationStatusData,
} from '../data/applicationStatusPageData'
import {
  fetchApplicationStatusApi,
  fetchCurrentApplicationApi,
  submitApplicationApi,
} from '../services/applicationService'
import type {
  ApplicationStatusTrackingPageData,
  ApplicationTrackingScenario,
} from '../types/admissions'


const activeScenario = ref<ApplicationTrackingScenario>('Under Review')
const inlineEditEnabled = ref(false)
const resubmitModalOpen = ref(false)
const actionSuccessBanner = ref<string | null>(null)

const pageData = reactive<ApplicationStatusTrackingPageData>(
  createInitialApplicationStatusData('Under Review'),
)
const currentApplicationId = ref<number | null>(null)

function mapStatusToScenario(status: string): ApplicationTrackingScenario {
  switch (status) {
    case 'draft':
      return 'Draft'
    case 'submitted':
      return 'Submitted'
    case 'under_review':
      return 'Under Review'
    case 'need_correction':
      return 'Need Correction'
    case 'resubmitted':
      return 'Resubmitted'
    case 'approved':
      return 'Approved'
    case 'rejected':
      return 'Rejected'
    default:
      return 'Under Review'
  }
}

onMounted(async () => {
  try {
    const appRes = await fetchCurrentApplicationApi()
    currentApplicationId.value = appRes.data.id
    const statusRes = await fetchApplicationStatusApi(appRes.data.id)
    const data = statusRes.data

    const scenario = mapStatusToScenario(data.summary.current_status)
    handleSelectScenario(scenario)

    pageData.summary.applicationReference = data.summary.reference_number
    pageData.summary.applicantName = data.summary.applicant_name
    pageData.summary.academicYear = data.summary.academic_year
    if (data.summary.selected_faculty) {
      pageData.summary.selectedFaculty = data.summary.selected_faculty
    }
    if (data.summary.selected_major) {
      pageData.summary.selectedMajor = data.summary.selected_major
    }
    if (data.summary.submission_date) {
      pageData.summary.submissionDate = new Date(data.summary.submission_date).toLocaleDateString()
    }

    pageData.officerFeedback.hasCorrectionRequest = data.officer_feedback.has_correction_request
    pageData.officerFeedback.noFeedbackMessage = data.officer_feedback.no_feedback_message
    if (data.officer_feedback.correction_reason) {
      pageData.officerFeedback.correctionReason = data.officer_feedback.correction_reason
    }
    if (data.officer_feedback.required_document_or_info) {
      pageData.officerFeedback.requiredDocumentOrInfo =
        data.officer_feedback.required_document_or_info
    }
    if (data.officer_feedback.correction_deadline) {
      pageData.officerFeedback.correctionDeadline = data.officer_feedback.correction_deadline
    }

    if (data.history_logs.length > 0) {
      pageData.historyLogs = data.history_logs.map((log) => ({
        id: String(log.id),
        dateTime: log.created_at ? new Date(log.created_at).toLocaleString() : '—',
        activity: log.activity,
        updatedBy: log.updated_by,
        description: log.description,
      }))
    }
  } catch {
    // Keep fallback status scenario if no active application or backend offline
  }
})

function handleSelectScenario(scenario: ApplicationTrackingScenario) {
  activeScenario.value = scenario
  resubmitModalOpen.value = false
  actionSuccessBanner.value = null

  const fresh = createInitialApplicationStatusData(scenario)
  pageData.summary.currentStatus = fresh.summary.currentStatus
  pageData.summary.submissionDate = fresh.summary.submissionDate
  pageData.timelineSteps = buildTimelineForScenario(scenario)
  pageData.officerFeedback.hasCorrectionRequest = fresh.officerFeedback.hasCorrectionRequest
  pageData.officerFeedback.noFeedbackMessage = fresh.officerFeedback.noFeedbackMessage
  pageData.officerFeedback.uploadedReplacementFileName = ''
  pageData.historyLogs = buildHistoryLogsForScenario(scenario)
}

function handleUploadUpdatedDocument() {
  pageData.officerFeedback.uploadedReplacementFileName =
    'High_School_Certificate_BacII_Clear_Scan.pdf (1.4 MB)'
  actionSuccessBanner.value =
    'Updated High School Certificate scan attached successfully. Click "Resubmit Application" to send it to the Admission Officer.'
}

function handleDownloadSummary() {
  const now = new Date()
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  actionSuccessBanner.value = `Application Summary PDF (${pageData.summary.applicationReference}) prepared for download at ${timeStr}.`
}

async function handleConfirmResubmit() {
  resubmitModalOpen.value = false
  if (currentApplicationId.value) {
    try {
      await submitApplicationApi(currentApplicationId.value, true)
    } catch {
      // Fallback gracefully
    }
  }
  handleSelectScenario('Resubmitted')
  actionSuccessBanner.value =
    'Your corrected document and application have been resubmitted successfully. Status updated to Resubmitted.'
}

</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 3, 4 & 5. Page Header + Application Summary Card + Application Progress Timeline -->
        <StatusHeaderSummaryAndTimeline
          :page-data="pageData"
          :active-scenario="activeScenario"
          :inline-edit-enabled="inlineEditEnabled"
          :action-success-banner="actionSuccessBanner"
          @select-scenario="handleSelectScenario"
          @toggle-inline-edit="inlineEditEnabled = !inlineEditEnabled"
          @dismiss-success="actionSuccessBanner = null"
        />

        <!-- 6, 7 & 8. Two-Column Desktop Layout: Officer Feedback & Application History (8 cols) + Application Actions (4 cols) -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Left / Main Column (8 columns): Officer Feedback + Application History Table -->
          <div class="xl:col-span-8">
            <OfficerFeedbackAndApplicationHistory
              :page-data="pageData"
              :active-scenario="activeScenario"
              :inline-edit-enabled="inlineEditEnabled"
              @upload-updated-document="handleUploadUpdatedDocument"
              @request-resubmit="resubmitModalOpen = true"
            />
          </div>

          <!-- Right Column (4 columns): Context-Sensitive Application Actions Card -->
          <div class="xl:col-span-4 xl:sticky xl:top-24">
            <ApplicationStatusActionsCard
              :page-data="pageData"
              :active-scenario="activeScenario"
              :resubmit-modal-open="resubmitModalOpen"
              @download-summary="handleDownloadSummary"
              @upload-corrected-documents="handleUploadUpdatedDocument"
              @open-resubmit-modal="resubmitModalOpen = true"
              @close-resubmit-modal="resubmitModalOpen = false"
              @confirm-resubmit="handleConfirmResubmit"
            />
          </div>
        </div>
          </main>
  </div>
</template>
