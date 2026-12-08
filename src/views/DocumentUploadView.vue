<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import DocumentPreviewModal from '../components/document-upload/DocumentPreviewModal.vue'
import DocumentUploadFormActions from '../components/document-upload/DocumentUploadFormActions.vue'
import DocumentUploadSlotCard from '../components/document-upload/DocumentUploadSlotCard.vue'
import DocumentUploadSummaryCard from '../components/document-upload/DocumentUploadSummaryCard.vue'
import ApplicationStepBanner from '../components/personal-info/ApplicationStepBanner.vue'
import {
  createInitialDocumentSlots,
  documentUploadStepIndicator,
} from '../data/documentUploadPageData'
import { navigateTo } from '../router'
import {
  deleteApplicationDocumentApi,
  fetchApplicationDocumentsApi,
  getOrCreateCurrentApplicationApi,
  uploadApplicationDocumentApi,
} from '../services/applicationService'
import type {
  DashboardNavId,
  DocumentUploadStatus,
  PortalDocumentSlotItem,
} from '../types/admissions'

const activeSidebarId = ref<DashboardNavId>('documents')

const documentSlots = ref<PortalDocumentSlotItem[]>(createInitialDocumentSlots())
const activePreset = ref<'empty' | 'mixed' | 'complete'>('empty')
const previewValidation = ref(false)
const draftSavedAt = ref<string | null>(null)
const stepCompleted = ref(false)
const previewModalItem = ref<PortalDocumentSlotItem | null>(null)
const currentApplicationId = ref<number | null>(null)
const uploadedDocumentIdBySlot = ref<Record<string, number>>({})

const slotIdToDocumentType: Record<string, string> = {
  'doc-portrait-photo': 'portrait_photo',
  'doc-national-id': 'national_id',
  'doc-hs-certificate': 'high_school_certificate',
  'doc-hs-exam-result': 'high_school_exam_result',
  'doc-birth-certificate': 'birth_certificate',
}

const documentTypeToSlotId: Record<string, string> = {
  portrait_photo: 'doc-portrait-photo',
  national_id: 'doc-national-id',
  high_school_certificate: 'doc-hs-certificate',
  high_school_exam_result: 'doc-hs-exam-result',
  birth_certificate: 'doc-birth-certificate',
}

onMounted(async () => {
  try {
    const app = await getOrCreateCurrentApplicationApi()
    currentApplicationId.value = app.id
    const docsRes = await fetchApplicationDocumentsApi(app.id)

    for (const slot of docsRes.data.slots) {
      const slotId = documentTypeToSlotId[slot.document_type]
      const target = documentSlots.value.find((item) => item.id === slotId)
      if (!target || !slot.document) continue

      uploadedDocumentIdBySlot.value[target.id] = slot.document.id
      target.uploadedFileName = slot.document.original_name
      target.uploadedFileSize = slot.document.formatted_file_size
      target.uploadProgress = 100
      target.status =
        slot.document.status === 'rejected' || slot.document.status === 'needs_replacement'
          ? 'Rejected'
          : 'Uploaded'
      if (slot.document.review_note) {
        target.reviewNote = slot.document.review_note
      }
      if (slot.document.rejection_reason) {
        target.rejectionReason = slot.document.rejection_reason
      }
    }
  } catch {
    // Keep default slots if offline
  }
})

// Required documents summary calculations
const requiredSlots = computed(() =>
  documentSlots.value.filter((item) => item.required),
)

const requiredTotal = computed(() => requiredSlots.value.length)

const uploadedRequiredCount = computed(
  () => requiredSlots.value.filter((item) => item.status === 'Uploaded').length,
)

const remainingRequiredCount = computed(
  () => requiredTotal.value - uploadedRequiredCount.value,
)

const overallProgressPercentage = computed(() => {
  if (requiredTotal.value === 0) return 0
  return Math.round((uploadedRequiredCount.value / requiredTotal.value) * 100)
})

const allRequiredUploaded = computed(() => remainingRequiredCount.value === 0)

const missingRequiredTitles = computed(() =>
  requiredSlots.value
    .filter((item) => item.status !== 'Uploaded')
    .map((item) => item.title),
)

watch(previewValidation, (enabled) => {
  if (enabled) {
    handleApplyPreset('mixed')
  } else {
    handleApplyPreset('empty')
  }
})

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function handleUploadFile(slotId: string, file?: File) {
  const target = documentSlots.value.find((item) => item.id === slotId)
  if (!target) return

  stepCompleted.value = false

  target.status = 'Uploading'
  target.uploadProgress = 65
  target.uploadedFileName = file ? file.name : target.sampleFileName
  target.uploadedFileSize = file ? formatFileSize(file.size) : target.sampleFileSize

  const documentType = slotIdToDocumentType[slotId]
  if (file && documentType) {
    try {
      const appId = currentApplicationId.value ?? (await getOrCreateCurrentApplicationApi()).id
      currentApplicationId.value = appId
      const res = await uploadApplicationDocumentApi(appId, documentType, file)
      uploadedDocumentIdBySlot.value[slotId] = res.data.id
      target.uploadedFileName = res.data.original_name
      target.uploadedFileSize = res.data.formatted_file_size
      target.status = 'Uploaded'
      target.uploadProgress = 100
      return
    } catch (error) {
      target.status = 'Rejected'
      target.uploadProgress = 0
      target.rejectionReason =
        error instanceof Error ? error.message : 'Failed to upload document.'
      return
    }
  }

  setTimeout(() => {
    target.status = 'Uploaded'
    target.uploadProgress = 100
  }, 350)
}

async function handleRemoveFile(slotId: string) {
  const target = documentSlots.value.find((item) => item.id === slotId)
  if (!target) return

  const docId = uploadedDocumentIdBySlot.value[slotId]
  if (docId && currentApplicationId.value) {
    try {
      await deleteApplicationDocumentApi(currentApplicationId.value, docId)
      delete uploadedDocumentIdBySlot.value[slotId]
    } catch {
      // Fallback gracefully
    }
  }

  stepCompleted.value = false
  target.status = 'Missing'
  target.uploadProgress = 0
  target.uploadedFileName = ''
  target.uploadedFileSize = ''
}

function handleSetStatus(slotId: string, status: DocumentUploadStatus) {
  const target = documentSlots.value.find((item) => item.id === slotId)
  if (!target) return

  stepCompleted.value = false
  target.status = status

  if (status === 'Missing') {
    target.uploadProgress = 0
    target.uploadedFileName = ''
    target.uploadedFileSize = ''
  } else if (status === 'Uploading') {
    target.uploadProgress = 58
    target.uploadedFileName = target.uploadedFileName || target.sampleFileName
    target.uploadedFileSize = target.uploadedFileSize || target.sampleFileSize
  } else if (status === 'Uploaded') {
    target.uploadProgress = 100
    target.uploadedFileName = target.uploadedFileName || target.sampleFileName
    target.uploadedFileSize = target.uploadedFileSize || target.sampleFileSize
  } else if (status === 'Rejected') {
    target.uploadProgress = 100
    target.uploadedFileName = target.uploadedFileName || target.sampleFileName
    target.uploadedFileSize = target.uploadedFileSize || target.sampleFileSize
  }
}

function handleApplyPreset(preset: 'empty' | 'mixed' | 'complete') {
  activePreset.value = preset
  stepCompleted.value = false

  if (preset === 'empty') {
    documentSlots.value = createInitialDocumentSlots()
    return
  }

  if (preset === 'mixed') {
    const fresh = createInitialDocumentSlots()
    // 1. Portrait Photo -> Uploaded (Green)
    if (fresh[0]) {
      fresh[0].status = 'Uploaded'
      fresh[0].uploadProgress = 100
      fresh[0].uploadedFileName = fresh[0].sampleFileName
      fresh[0].uploadedFileSize = fresh[0].sampleFileSize
    }
    // 2. National ID Card -> Uploading (Orange)
    if (fresh[1]) {
      fresh[1].status = 'Uploading'
      fresh[1].uploadProgress = 64
      fresh[1].uploadedFileName = fresh[1].sampleFileName
      fresh[1].uploadedFileSize = fresh[1].sampleFileSize
    }
    // 3. High School Certificate -> Rejected (Red)
    if (fresh[2]) {
      fresh[2].status = 'Rejected'
      fresh[2].uploadProgress = 100
      fresh[2].uploadedFileName = fresh[2].sampleFileName
      fresh[2].uploadedFileSize = fresh[2].sampleFileSize
    }
    // 4. High School Examination Result -> Missing (Neutral)
    if (fresh[3]) {
      fresh[3].status = 'Missing'
      fresh[3].uploadProgress = 0
    }
    // 5. Birth Certificate (Optional) -> Uploaded
    if (fresh[4]) {
      fresh[4].status = 'Uploaded'
      fresh[4].uploadProgress = 100
      fresh[4].uploadedFileName = fresh[4].sampleFileName
      fresh[4].uploadedFileSize = fresh[4].sampleFileSize
    }
    documentSlots.value = fresh
    return
  }

  if (preset === 'complete') {
    const fresh = createInitialDocumentSlots()
    fresh.forEach((slot) => {
      if (slot.required) {
        slot.status = 'Uploaded'
        slot.uploadProgress = 100
        slot.uploadedFileName = slot.sampleFileName
        slot.uploadedFileSize = slot.sampleFileSize
      }
    })
    documentSlots.value = fresh
  }
}

function handleSaveDraft() {
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  stepCompleted.value = false
}

function handlePrevious() {
  navigateTo('/faculty-major')
}

function handleContinue() {
  if (!allRequiredUploaded.value) return
  stepCompleted.value = true
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  navigateTo('/review-submit')
}

function handleSidebarSelect(id: DashboardNavId) {
  if (id === 'dashboard') {
    navigateTo('/dashboard')
    return
  }
  if (id === 'personal-info') {
    navigateTo('/personal-information')
    return
  }
  if (id === 'academic-background') {
    navigateTo('/academic-background')
    return
  }
  if (id === 'faculty-major') {
    navigateTo('/faculty-major')
    return
  }
  if (id === 'my-application' || id === 'review-submit') {
    navigateTo('/my-application')
    return
  }
  if (id === 'examination') {
    navigateTo('/examination')
    return
  }
  if (id === 'results') {
    navigateTo('/examination-results')
    return
  }
  if (id === 'notifications') {
    navigateTo('/notifications')
    return
  }
  if (id === 'my-profile' || id === 'profile-settings') {
    navigateTo('/my-profile')
    return
  }
  if (id === 'help-support') {
    navigateTo('/help-support')
    return
  }
  activeSidebarId.value = id
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 2. Application Progress (Step 4 of 5 — Document Upload Active) -->
        <ApplicationStepBanner
          :steps="documentUploadStepIndicator"
          :current-step-number="4"
          step-title="Application Progress — Document Upload"
          :preview-validation="previewValidation"
          @select-step="handleSidebarSelect"
          @toggle-validation-preview="previewValidation = !previewValidation"
        />

        <!-- 3 & 6. Page Heading + Upload Summary Card -->
        <DocumentUploadSummaryCard
          :required-total="requiredTotal"
          :uploaded-required-count="uploadedRequiredCount"
          :remaining-required-count="remainingRequiredCount"
          :overall-progress-percentage="overallProgressPercentage"
          :active-preset="activePreset"
          @apply-preset="handleApplyPreset"
        />

        <!-- 4 & 5. Individual Document Upload Cards Grid -->
        <section aria-label="Document Upload Cards" class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <DocumentUploadSlotCard
            v-for="slot in documentSlots"
            :key="slot.id"
            :slot-item="slot"
            @upload-file="handleUploadFile"
            @remove-file="handleRemoveFile"
            @preview-file="previewModalItem = $event"
            @set-status="handleSetStatus"
          />
        </section>

        <!-- 7. Form Actions -->
        <DocumentUploadFormActions
          :all-required-uploaded="allRequiredUploaded"
          :missing-required-titles="missingRequiredTitles"
          :draft-saved-at="draftSavedAt"
          :step-completed="stepCompleted"
          @previous="handlePrevious"
          @save-draft="handleSaveDraft"
          @continue="handleContinue"
        />
          </main>

    <DocumentPreviewModal :item="previewModalItem" @close="previewModalItem = null" />
  </div>
</template>
