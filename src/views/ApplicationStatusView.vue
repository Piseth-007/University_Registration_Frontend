<script setup lang="ts">
import { reactive, ref } from 'vue'
import ApplicationStatusActionsCard from '../components/application-status/ApplicationStatusActionsCard.vue'
import OfficerFeedbackAndApplicationHistory from '../components/application-status/OfficerFeedbackAndApplicationHistory.vue'
import StatusHeaderSummaryAndTimeline from '../components/application-status/StatusHeaderSummaryAndTimeline.vue'
import {
  buildHistoryLogsForScenario,
  buildTimelineForScenario,
  createInitialApplicationStatusData,
} from '../data/applicationStatusPageData'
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

function handleConfirmResubmit() {
  resubmitModalOpen.value = false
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
