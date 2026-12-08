<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import DashboardFooter from '../components/dashboard/DashboardFooter.vue'
import OfficerSidebar from '../components/officer-dashboard/OfficerSidebar.vue'
import OfficerTopNav from '../components/officer-dashboard/OfficerTopNav.vue'
import {
  officerDropdownNotifications,
  officerProfileSummary,
  officerSidebarItems,
} from '../data/officerDashboardData'
import {
  createInitialDocVerificationRecords,
  docStatusFilterOptions,
  docTypeFilterOptions,
} from '../data/officerDocumentVerificationData'
import { logoutStudentSession, navigateTo } from '../router'
import { fetchNotificationsApi } from '../services/notificationService'
import {
  fetchAdminDocumentsApi,
  verifyAdminDocumentApi,
  type ApiAdminDocument,
} from '../services/officerDocumentService'
import { assignedStaffFaculty, authUser, userInitials } from '../stores/auth'
import type {
  DocVerificationRecord,
  DocVerificationStatus,
  DocVerificationType,
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const activeSidebarId = ref<OfficerNavId>('document-verification')
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)
const notifications = ref<OfficerNotificationDropdownItem[]>(
  officerDropdownNotifications.map((n) => ({ ...n })),
)

const allDocs = ref<DocVerificationRecord[]>(createInitialDocVerificationRecords())
const searchQuery = ref('')
const statusFilter = ref<'All Statuses' | DocVerificationStatus>('All Statuses')
const typeFilter = ref<string>('All Document Types')

const facultyDocs = computed(() =>
  allDocs.value.filter(
    (doc) => doc.faculty.toLowerCase() === assignedStaffFaculty.value.toLowerCase(),
  ),
)

const filteredDocs = computed(() => {
  const q = (searchQuery.value.trim() || globalSearchQuery.value.trim()).toLowerCase()
  return facultyDocs.value.filter((doc) => {
    const matchStatus =
      statusFilter.value === 'All Statuses' || doc.status === statusFilter.value
    const matchType =
      typeFilter.value === 'All Document Types' || doc.documentType === typeFilter.value
    const matchSearch =
      !q ||
      doc.applicationId.toLowerCase().includes(q) ||
      doc.studentName.toLowerCase().includes(q) ||
      doc.documentName.toLowerCase().includes(q) ||
      doc.fileName.toLowerCase().includes(q)
    return matchStatus && matchType && matchSearch
  })
})

const summaryStats = computed(() => {
  const list = facultyDocs.value
  return {
    total: list.length,
    pending: list.filter((d) => d.status === 'Pending').length,
    verified: list.filter((d) => d.status === 'Verified').length,
    flagged: list.filter((d) => d.status === 'Rejected' || d.status === 'Needs Replacement').length,
  }
})

const selectedDoc = ref<DocVerificationRecord | null>(facultyDocs.value[0] ?? null)
const reviewNote = ref('')
const actionToast = ref('')

function mapDocStatus(status: string): DocVerificationStatus {
  switch (status) {
    case 'verified':
      return 'Verified'
    case 'rejected':
      return 'Rejected'
    case 'needs_replacement':
      return 'Needs Replacement'
    default:
      return 'Pending'
  }
}

function mapDocType(type: string): DocVerificationType {
  switch (type) {
    case 'portrait_photo':
      return 'Student Photograph'
    case 'national_id':
      return 'National ID / Passport'
    case 'high_school_certificate':
      return 'High School Certificate'
    case 'birth_certificate':
      return 'Birth Certificate'
    default:
      return 'Other Supporting Documents'
  }
}

function mapApiDocRecord(doc: ApiAdminDocument): DocVerificationRecord {
  const ext = doc.original_name.split('.').pop()?.toUpperCase()
  const fileType: 'PDF' | 'JPG' | 'PNG' | 'DOCX' =
    ext === 'PNG' ? 'PNG' : ext === 'JPG' || ext === 'JPEG' ? 'JPG' : ext === 'DOCX' ? 'DOCX' : 'PDF'

  return {
    id: String(doc.id),
    applicationId: doc.application?.reference_number || `APP-${doc.application_id}`,
    studentName:
      doc.application?.personal_info?.full_name_english ||
      doc.application?.user?.name ||
      'Applicant',
    faculty: doc.application?.faculty?.name || assignedStaffFaculty.value,
    documentType: mapDocType(doc.document_type),
    documentName: doc.type_label || doc.original_name,
    fileName: doc.original_name,
    fileType,
    fileSize: doc.formatted_file_size || '—',
    pageCount: 1,
    uploadDate: doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString() : '—',
    uploadSortKey: doc.uploaded_at || '',
    status: mapDocStatus(doc.status),
    assignedOfficer: doc.verifier?.name || 'Unassigned',
    markedReviewed: doc.status !== 'pending',
    studentVisibleFeedback: doc.rejection_reason || doc.review_note || '',
    history: [],
  }
}

onMounted(async () => {
  try {
    const [docsRes, notifRes] = await Promise.all([
      fetchAdminDocumentsApi({ per_page: 50 }),
      fetchNotificationsApi({ per_page: 10 }),
    ])
    if (docsRes.data.length > 0) {
      allDocs.value = docsRes.data.map(mapApiDocRecord)
      selectedDoc.value = facultyDocs.value[0] ?? allDocs.value[0] ?? null
    }
    notifications.value = notifRes.data.map((n) => ({
      id: String(n.id),
      title: n.title,
      timestamp: n.created_at
        ? new Date(n.created_at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })
        : 'Recently',
      unread: n.unread,
    }))
  } catch {
    // Keep fallback sample documents if offline
  }
})

const quickRemarks = [
  'Document is clear, authentic, and verified.',
  'Blurry or cropped scan — please re-upload a clear copy.',
  'Missing official stamp or signature — replacement required.',
]

function selectDoc(doc: DocVerificationRecord) {
  selectedDoc.value = doc
  reviewNote.value = doc.studentVisibleFeedback || ''
}

async function applyDocDecision(status: DocVerificationStatus) {
  if (!selectedDoc.value) return
  const note = reviewNote.value.trim()
  const numericId = Number(selectedDoc.value.id)

  if (!Number.isNaN(numericId) && status !== 'Pending') {
    const apiStatus =
      status === 'Verified'
        ? 'verified'
        : status === 'Rejected'
          ? 'rejected'
          : 'needs_replacement'

    try {
      await verifyAdminDocumentApi(numericId, {
        status: apiStatus,
        review_note: note || undefined,
        rejection_reason:
          apiStatus === 'verified'
            ? undefined
            : note || 'Please upload a clearer or valid document.',
      })
    } catch (error) {
      actionToast.value =
        error instanceof Error ? error.message : 'Unable to save document verification.'
      setTimeout(() => {
        actionToast.value = ''
      }, 4000)
      return
    }
  }

  const previousStatus = selectedDoc.value.status
  selectedDoc.value.status = status
  selectedDoc.value.markedReviewed = true
  selectedDoc.value.studentVisibleFeedback = note
  selectedDoc.value.history.unshift({
    id: `h-${Date.now()}`,
    action: `Marked as ${status}`,
    previousStatus,
    newStatus: status,
    officerName: authUser.value?.name || officerProfileSummary.officerName,
    dateTime: new Date().toLocaleString(),
    comment: note,
  })
  actionToast.value = `${selectedDoc.value.documentName} (${selectedDoc.value.applicationId}) marked as ${status}.`
  setTimeout(() => {
    actionToast.value = ''
  }, 3500)
}

function handleSelectNav(id: OfficerNavId) {
  if (id === 'dashboard') navigateTo('/officer-dashboard')
  else if (id === 'applications') navigateTo('/officer-applications')
  else if (id === 'admission-decisions') navigateTo('/officer-decisions')
  else if (id === 'notifications') navigateTo('/officer-notifications')
  else if (id === 'my-profile') navigateTo('/officer-profile')
}
</script>

<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#252525] flex flex-col lg:flex-row">
    <OfficerSidebar
      :items="officerSidebarItems"
      :active-id="activeSidebarId"
      :mobile-open="mobileSidebarOpen"
      :officer-id="officerProfileSummary.officerId"
      @select="handleSelectNav"
      @close-mobile="mobileSidebarOpen = false"
      @logout="logoutStudentSession()"
    />

    <div class="flex-1 flex flex-col min-w-0">
      <OfficerTopNav
        :officer-name="authUser?.name || officerProfileSummary.officerName"
        :role-title="authUser?.role?.description || officerProfileSummary.roleTitle"
        :officer-id="officerProfileSummary.officerId"
        :avatar-initials="authUser ? userInitials : officerProfileSummary.avatarInitials"
        active-section-label="Document Verification"
        v-model:global-search-query="globalSearchQuery"
        :notifications="notifications"
        :notification-dropdown-open="notificationDropdownOpen"
        :profile-dropdown-open="profileDropdownOpen"
        @open-mobile-sidebar="mobileSidebarOpen = true"
        @toggle-notification-dropdown="
          notificationDropdownOpen = !notificationDropdownOpen;
          profileDropdownOpen = false
        "
        @toggle-profile-dropdown="
          profileDropdownOpen = !profileDropdownOpen;
          notificationDropdownOpen = false
        "
        @close-dropdowns="
          notificationDropdownOpen = false;
          profileDropdownOpen = false
        "
        @mark-all-notifications-read="notifications.forEach((n) => (n.unread = false))"
        @select-nav="handleSelectNav"
        @logout="logoutStudentSession()"
      />

      <main class="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1440px] w-full mx-auto space-y-6">
        <!-- Action Toast -->
        <div
          v-if="actionToast"
          role="status"
          class="bg-[#F0FDF4] border border-[#BBF7D0] rounded-[4px] px-4 py-3 text-[13px] text-[#166534] font-semibold"
        >
          {{ actionToast }}
        </div>

        <!-- 4 Summary Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Faculty Documents</span>
            <p class="text-[26px] font-bold text-[#781D2B] mt-1">{{ summaryStats.total }}</p>
          </div>
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Pending Verification</span>
            <p class="text-[26px] font-bold text-[#B45309] mt-1">{{ summaryStats.pending }}</p>
          </div>
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Verified</span>
            <p class="text-[26px] font-bold text-[#166534] mt-1">{{ summaryStats.verified }}</p>
          </div>
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Rejected / Replacement</span>
            <p class="text-[26px] font-bold text-[#B91C1C] mt-1">{{ summaryStats.flagged }}</p>
          </div>
        </div>

        <!-- Filters -->
        <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4 flex flex-wrap items-center gap-3">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search application ID, student, or filename..."
            class="flex-1 min-w-[220px] px-3 py-2 text-[13px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px]"
          />
          <select
            v-model="statusFilter"
            class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
          >
            <option v-for="st in docStatusFilterOptions" :key="st" :value="st">{{ st }}</option>
          </select>
          <select
            v-model="typeFilter"
            class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
          >
            <option v-for="tp in docTypeFilterOptions" :key="tp" :value="tp">{{ tp }}</option>
          </select>
        </div>

        <!-- Split Workspace: Document List + Verification Panel -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Left: Document Table -->
          <div class="xl:col-span-7 bg-white border border-[#E2E4E9] rounded-[4px] overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-[13px]">
                <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase border-b border-[#E2E4E9]">
                  <tr>
                    <th class="px-4 py-3">Applicant</th>
                    <th class="px-4 py-3">Document</th>
                    <th class="px-4 py-3">Uploaded</th>
                    <th class="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#EBECEF]">
                  <tr
                    v-for="doc in filteredDocs"
                    :key="doc.id"
                    class="cursor-pointer transition-colors"
                    :class="
                      selectedDoc?.id === doc.id
                        ? 'bg-[#FDF7F8]'
                        : 'hover:bg-[#FAFAFB]'
                    "
                    @click="selectDoc(doc)"
                  >
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[#252525]">{{ doc.studentName }}</p>
                      <p class="text-[11.5px] font-mono text-[#781D2B]">{{ doc.applicationId }}</p>
                    </td>
                    <td class="px-4 py-3">
                      <p class="font-medium text-[#252525]">{{ doc.documentName }}</p>
                      <p class="text-[11.5px] text-[#6B7280]">{{ doc.fileName }} ({{ doc.fileSize }})</p>
                    </td>
                    <td class="px-4 py-3 text-[#6B7280] whitespace-nowrap">{{ doc.uploadDate }}</td>
                    <td class="px-4 py-3">
                      <span
                        class="px-2 py-0.5 rounded-[3px] text-[11px] font-semibold whitespace-nowrap"
                        :class="
                          doc.status === 'Verified'
                            ? 'bg-[#F0FDF4] text-[#166534]'
                            : doc.status === 'Pending'
                              ? 'bg-[#FFFBEB] text-[#B45309]'
                              : 'bg-[#FEF2F2] text-[#B91C1C]'
                        "
                      >
                        {{ doc.status }}
                      </span>
                    </td>
                  </tr>
                  <tr v-if="filteredDocs.length === 0">
                    <td colspan="4" class="px-4 py-8 text-center text-[#6B7280]">
                      No documents found for {{ assignedStaffFaculty }} matching your filters.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Right: Inspection & Action Panel -->
          <div class="xl:col-span-5 bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
            <template v-if="selectedDoc">
              <div class="pb-3 border-b border-[#EBECEF]">
                <span class="text-[10.5px] font-bold uppercase tracking-wider text-[#781D2B]">
                  Document Inspection
                </span>
                <h2 class="text-[17px] font-bold text-[#252525] mt-0.5">
                  {{ selectedDoc.documentName }}
                </h2>
                <p class="text-[12.5px] text-[#6B7280]">
                  {{ selectedDoc.studentName }} • {{ selectedDoc.applicationId }}
                </p>
              </div>

              <!-- Document Preview Box -->
              <div class="bg-[#F9FAFB] border border-dashed border-[#D1D5DB] rounded-[4px] p-6 text-center space-y-2">
                <span class="inline-block px-2.5 py-1 rounded-[3px] bg-[#781D2B] text-white text-[11px] font-bold">
                  {{ selectedDoc.fileType }}
                </span>
                <p class="text-[13px] font-semibold text-[#252525]">{{ selectedDoc.fileName }}</p>
                <p class="text-[12px] text-[#6B7280]">
                  {{ selectedDoc.fileSize }} • {{ selectedDoc.pageCount }} {{ selectedDoc.pageCount === 1 ? 'page' : 'pages' }} • Uploaded {{ selectedDoc.uploadDate }}
                </p>
              </div>

              <!-- Quick Feedback Templates -->
              <div class="space-y-2">
                <label class="block text-[12.5px] font-semibold text-[#252525]">
                  Officer Verification Remarks
                </label>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    v-for="tpl in quickRemarks"
                    :key="tpl"
                    type="button"
                    class="text-[11px] px-2 py-1 rounded-[3px] bg-[#F5F6F8] hover:bg-[#FDF2F4] text-[#555555] hover:text-[#781D2B] border border-[#E2E4E9] cursor-pointer"
                    @click="reviewNote = tpl"
                  >
                    + {{ tpl.slice(0, 34) }}...
                  </button>
                </div>
                <textarea
                  v-model="reviewNote"
                  rows="3"
                  placeholder="Enter feedback visible to the student if replacement or rejection is needed..."
                  class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px] focus:outline-none focus:border-[#781D2B]"
                ></textarea>
              </div>

              <!-- Verification Decision Buttons -->
              <div class="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  class="py-2 px-3 bg-[#166534] hover:bg-[#14532D] text-white text-[12.5px] font-semibold rounded-[3px] cursor-pointer"
                  @click="applyDocDecision('Verified')"
                >
                  Verify
                </button>
                <button
                  type="button"
                  class="py-2 px-3 bg-[#D97706] hover:bg-[#B45309] text-white text-[12.5px] font-semibold rounded-[3px] cursor-pointer"
                  @click="applyDocDecision('Needs Replacement')"
                >
                  Re-upload
                </button>
                <button
                  type="button"
                  class="py-2 px-3 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12.5px] font-semibold rounded-[3px] cursor-pointer"
                  @click="applyDocDecision('Rejected')"
                >
                  Reject
                </button>
              </div>

              <!-- Document History -->
              <div class="pt-3 border-t border-[#EBECEF] space-y-2">
                <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Verification Trail
                </span>
                <ul class="space-y-2 text-[12px]">
                  <li v-for="h in selectedDoc.history" :key="h.id" class="p-2.5 bg-[#FAFAFB] border border-[#EBECEF] rounded-[3px]">
                    <p class="font-semibold text-[#252525]">{{ h.action }}</p>
                    <p class="text-[#6B7280]">{{ h.officerName }} • {{ h.dateTime }}</p>
                    <p v-if="h.comment" class="text-[#555555] mt-1">{{ h.comment }}</p>
                  </li>
                </ul>
              </div>
            </template>

            <div v-else class="py-10 text-center text-[13px] text-[#6B7280]">
              Select a document from the left queue to inspect and verify.
            </div>
          </div>
        </div>
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
