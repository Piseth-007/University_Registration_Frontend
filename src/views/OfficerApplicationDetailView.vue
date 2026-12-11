<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import DashboardFooter from '../components/dashboard/DashboardFooter.vue'
import OfficerSidebar from '../components/officer-dashboard/OfficerSidebar.vue'
import OfficerTopNav from '../components/officer-dashboard/OfficerTopNav.vue'
import {
  officerProfileSummary,
  officerSidebarItems,
} from '../data/officerDashboardData'
import { logoutStudentSession, navigateTo, useRoute } from '../router'
import {
  decideApplicationApi,
  fetchAdminApplicationsApi,
  requestApplicationCorrectionApi,
  startApplicationReviewApi,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import { verifyAdminDocumentApi } from '../services/officerDocumentService'
import { assignedStaffFaculty, authUser, userInitials } from '../stores/auth'
import type {
  OfficerManagedApplicationRecord,
  OfficerManagedAppStatus,
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const { query } = useRoute()

const activeSidebarId = ref<OfficerNavId>('applications')
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)
const notifications = ref<OfficerNotificationDropdownItem[]>([])

const records = ref<OfficerManagedApplicationRecord[]>([])

onMounted(async () => {
  try {
    const res = await fetchAdminApplicationsApi({ per_page: 50 })
    records.value = res.data
      .filter((app: ApiAdminApplication) => app.status !== 'draft')
      .map((app: ApiAdminApplication) => {
        const personal = app.personal_info as {
          full_name_english?: string
          full_name_khmer?: string
          phone?: string
          gender?: string
          date_of_birth?: string
          current_address?: string
        } | null
        const academic = app.academic_background as {
          high_school_name_khmer?: string
          high_school_graduation_year?: string | number
          bacll_grade?: string
        } | null
        const docs = app.documents ?? []
        const submittedDate = app.submitted_at || app.created_at
        const status: OfficerManagedAppStatus =
          app.status === 'under_review'
            ? 'Under Review'
            : app.status === 'need_correction'
              ? 'Need Correction'
              : app.status === 'approved'
                ? 'Approved'
                : app.status === 'rejected'
                  ? 'Rejected'
                  : 'Submitted'

        return {
          id: String(app.id),
          applicationId: app.reference_number,
          studentName: personal?.full_name_english || app.user?.name || 'Applicant',
          studentNameKhmer: personal?.full_name_khmer || '',
          gender: personal?.gender === 'Female' ? 'Female' : 'Male',
          dateOfBirth: personal?.date_of_birth || '—',
          email: app.user?.email || '',
          phoneNumber: personal?.phone || '—',
          address: personal?.current_address || '—',
          previousSchool: academic?.high_school_name_khmer || '—',
          graduationYear: academic?.high_school_graduation_year
            ? String(academic.high_school_graduation_year)
            : '—',
          previousQualification: 'High School Diploma (BacII)',
          gpaOrGrade: academic?.bacll_grade || '—',
          academicYear: app.academic_year,
          faculty: app.faculty?.name || assignedStaffFaculty.value,
          major: app.major?.name || 'Unassigned',
          submissionDate: submittedDate ? new Date(submittedDate).toLocaleDateString() : 'Draft',
          submissionSortKey: submittedDate || '',
          status,
          assignedOfficer: app.reviewer?.name || 'Unassigned',
          examCode: app.exam_code || undefined,
          paymentMethod: app.payment_method || undefined,
          paymentReference: app.payment_reference || undefined,
          paymentStatus: app.payment_status || undefined,
          submittedDocuments: docs.map((d) => {
            const ext = d.original_name.split('.').pop()?.toUpperCase()
            const fileType: 'PDF' | 'JPG' | 'PNG' =
              ext === 'PNG' ? 'PNG' : ext === 'JPG' || ext === 'JPEG' ? 'JPG' : 'PDF'
            return {
              id: String(d.id),
              documentName: d.type_label || d.original_name,
              fileType,
              uploadDate: d.uploaded_at ? new Date(d.uploaded_at).toLocaleDateString() : '—',
              verificationStatus:
                d.status === 'verified'
                  ? 'Verified'
                  : d.status === 'rejected' || d.status === 'needs_replacement'
                    ? 'Correction Needed'
                    : 'Pending Review',
            }
          }),
          applicationHistory: (app.status_histories ?? []).map((h) => ({
            dateTime: h.created_at ? new Date(h.created_at).toLocaleString() : '—',
            activity: h.activity,
            actor: h.actor?.name || 'System',
          })),
        }
      })
  } catch {
    // Keep fallback sample application detail if offline
  }
})

const requestedAppId = computed(() => {
  const params = new URLSearchParams(query.value)
  return params.get('id') || ''
})

const application = computed<OfficerManagedApplicationRecord | null>(() => {
  if (requestedAppId.value) {
    const exact = records.value.find(
      (r) => r.applicationId === requestedAppId.value || r.id === requestedAppId.value,
    )
    if (exact) return exact
  }
  const facultyMatch = records.value.find(
    (r) => r.faculty.toLowerCase() === assignedStaffFaculty.value.toLowerCase(),
  )
  return facultyMatch ?? records.value[0] ?? null
})

const reviewRemark = ref('')
const actionToast = ref('')

watch(requestedAppId, () => {
  reviewRemark.value = ''
  actionToast.value = ''
})

async function updateStatus(nextStatus: OfficerManagedAppStatus) {
  if (!application.value) return
  const note = reviewRemark.value.trim()
  const numericId = Number(application.value.id)

  if (!Number.isNaN(numericId)) {
    try {
      if (nextStatus === 'Under Review') {
        await startApplicationReviewApi(numericId, note || undefined)
      } else if (nextStatus === 'Need Correction') {
        await requestApplicationCorrectionApi(numericId, {
          correction_reason: note || 'Please review and update your application.',
        })
      } else if (nextStatus === 'Approved') {
        const decideRes = await decideApplicationApi(numericId, {
          decision: 'approved',
          officer_feedback: note || undefined,
        })
        if (decideRes.data.exam_code) {
          application.value.examCode = decideRes.data.exam_code
        }
        if (decideRes.data.payment_status) {
          application.value.paymentStatus = decideRes.data.payment_status
        }
      } else if (nextStatus === 'Rejected') {
        await decideApplicationApi(numericId, {
          decision: 'rejected',
          officer_feedback: note || 'Application did not meet admission requirements.',
        })
      }
    } catch (error) {
      actionToast.value =
        error instanceof Error ? error.message : 'Unable to update application status.'
      setTimeout(() => {
        actionToast.value = ''
      }, 4000)
      return
    }
  }

  application.value.status = nextStatus
  application.value.applicationHistory.unshift({
    dateTime: new Date().toLocaleString(),
    activity: note
      ? `Status updated to ${nextStatus} — ${note}`
      : `Status updated to ${nextStatus}`,
    actor: authUser.value?.name || officerProfileSummary.officerName,
  })
  actionToast.value =
    nextStatus === 'Approved' && application.value.examCode
      ? `Application ${application.value.applicationId} approved — Exam Code issued: ${application.value.examCode}`
      : `Application ${application.value.applicationId} updated to "${nextStatus}".`
  reviewRemark.value = ''
  setTimeout(() => {
    actionToast.value = ''
  }, 3500)
}

async function toggleDocVerification(
  docIdx: number,
  status: 'Verified' | 'Pending Review' | 'Correction Needed',
) {
  if (!application.value) return
  const doc = application.value.submittedDocuments[docIdx]
  if (!doc) return

  const numericDocId = Number(doc.id)
  if (!Number.isNaN(numericDocId) && status !== 'Pending Review') {
    try {
      await verifyAdminDocumentApi(numericDocId, {
        status: status === 'Verified' ? 'verified' : 'needs_replacement',
        rejection_reason:
          status === 'Correction Needed' ? 'Please upload a clearer replacement scan.' : undefined,
      })
    } catch {
      // Fallback gracefully
    }
  }

  doc.verificationStatus = status
  application.value.applicationHistory.unshift({
    dateTime: new Date().toLocaleString(),
    activity: `Document "${doc.documentName}" marked as ${status}`,
    actor: authUser.value?.name || officerProfileSummary.officerName,
  })
  actionToast.value = `Document "${doc.documentName}" marked as ${status}.`
  setTimeout(() => {
    actionToast.value = ''
  }, 3000)
}

function handleSelectNav(id: OfficerNavId) {
  if (id === 'dashboard') navigateTo('/officer-dashboard')
  else if (id === 'applications') navigateTo('/officer-applications')
  else if (id === 'document-verification') navigateTo('/officer-documents')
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
        active-section-label="Application Review"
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
        <!-- Back Navigation + Application Header -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            class="inline-flex items-center gap-2 text-[13px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
            @click="navigateTo('/officer-applications')"
          >
            <span>← Back to Applications</span>
          </button>
          <span class="text-[12px] text-[#6B7280]">
            Assigned Faculty: <strong class="text-[#252525]">{{ assignedStaffFaculty }}</strong>
          </span>
        </div>

        <div
          v-if="actionToast"
          role="status"
          class="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-4 py-3 text-[13px] text-[#166534] font-semibold"
        >
          {{ actionToast }}
        </div>

        <template v-if="application">
          <!-- Applicant Summary Header Card -->
          <section class="bg-white border border-[#E2E4E9] border-l-4 border-l-[#781D2B] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-[12.5px] font-bold text-[#781D2B]">
                  {{ application.applicationId }}
                </span>
                <span
                  class="px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold"
                  :class="
                    application.status === 'Approved'
                      ? 'bg-[#F0FDF4] text-[#166534]'
                      : application.status === 'Rejected'
                        ? 'bg-[#FEF2F2] text-[#B91C1C]'
                        : application.status === 'Need Correction'
                          ? 'bg-[#FFFBEB] text-[#B45309]'
                          : 'bg-[#FDF2F4] text-[#781D2B]'
                  "
                >
                  {{ application.status }}
                </span>
                <span class="text-[12px] text-[#6B7280]">
                  Submitted {{ application.submissionDate }} • Academic Year {{ application.academicYear }}
                </span>
              </div>
              <h1 class="text-[24px] font-bold text-[#252525]">
                {{ application.studentName }}
                <span class="text-[16px] font-normal text-[#6B7280] ml-2">
                  ({{ application.studentNameKhmer }})
                </span>
              </h1>
              <p class="text-[13.5px] text-[#555555]">
                <strong>{{ application.major }}</strong> — {{ application.faculty }}
              </p>
              <div class="flex flex-wrap items-center gap-2 pt-1 text-[12px]">
                <span
                  class="px-2.5 py-0.5 rounded-xl font-semibold border"
                  :class="
                    application.paymentStatus === 'verified'
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                      : application.paymentReference
                        ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                        : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#6B7280]'
                  "
                >
                  Fee Payment:
                  {{
                    application.paymentStatus === 'verified'
                      ? 'Verified ($15)'
                      : application.paymentReference
                        ? `Submitted (Ref: ${application.paymentReference})`
                        : 'Unpaid'
                  }}
                </span>
                <span
                  v-if="application.examCode"
                  class="px-2.5 py-0.5 rounded-xl font-mono font-bold bg-[#ECFDF5] border border-[#86EFAC] text-[#15803D]"
                >
                  Exam Code: {{ application.examCode }}
                </span>
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="px-4 py-2 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13px] font-semibold rounded-xl cursor-pointer"
                @click="updateStatus('Under Review')"
              >
                Mark Under Review
              </button>
              <button
                type="button"
                class="px-4 py-2 bg-[#166534] hover:bg-[#14532D] text-white text-[13px] font-semibold rounded-xl cursor-pointer"
                @click="updateStatus('Approved')"
              >
                Approve Application
              </button>
            </div>
          </section>

          <!-- Main 2-Column Detail Layout -->
          <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <!-- Left 8 Cols: Personal Info + Academic Background + Documents -->
            <div class="xl:col-span-8 space-y-6">
              <!-- Personal Information -->
              <section class="bg-white border border-[#E2E4E9] rounded-2xl p-6 space-y-4">
                <h2 class="text-[16px] font-bold pb-3 border-b border-[#EBECEF]">
                  1. Personal Information
                </h2>
                <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px]">
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Full Name (English)</dt>
                    <dd class="font-semibold text-[#252525] mt-0.5">{{ application.studentName }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Full Name (Khmer)</dt>
                    <dd class="font-semibold text-[#252525] mt-0.5">{{ application.studentNameKhmer }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Gender &amp; Date of Birth</dt>
                    <dd class="text-[#252525] mt-0.5">{{ application.gender }} • {{ application.dateOfBirth }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Email Address</dt>
                    <dd class="text-[#252525] mt-0.5">{{ application.email }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Phone Number</dt>
                    <dd class="text-[#252525] mt-0.5">{{ application.phoneNumber }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Residential Address</dt>
                    <dd class="text-[#252525] mt-0.5">{{ application.address }}</dd>
                  </div>
                </dl>
              </section>

              <!-- Academic Background & Program Selection -->
              <section class="bg-white border border-[#E2E4E9] rounded-2xl p-6 space-y-4">
                <h2 class="text-[16px] font-bold pb-3 border-b border-[#EBECEF]">
                  2. Academic Background &amp; Program Selection
                </h2>
                <dl class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px]">
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Previous High School</dt>
                    <dd class="font-semibold text-[#252525] mt-0.5">{{ application.previousSchool }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Graduation Year</dt>
                    <dd class="text-[#252525] mt-0.5">{{ application.graduationYear }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Qualification</dt>
                    <dd class="text-[#252525] mt-0.5">{{ application.previousQualification }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">GPA / BacII Grade</dt>
                    <dd class="font-bold text-[#781D2B] mt-0.5">{{ application.gpaOrGrade }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Selected Faculty</dt>
                    <dd class="font-semibold text-[#252525] mt-0.5">{{ application.faculty }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11.5px] font-semibold uppercase text-[#6B7280]">Selected Major</dt>
                    <dd class="font-semibold text-[#252525] mt-0.5">{{ application.major }}</dd>
                  </div>
                </dl>
              </section>

              <!-- Submitted Documents Verification -->
              <section class="bg-white border border-[#E2E4E9] rounded-2xl p-6 space-y-4">
                <h2 class="text-[16px] font-bold pb-3 border-b border-[#EBECEF]">
                  3. Submitted Documents ({{ application.submittedDocuments.length }})
                </h2>
                <ul class="divide-y divide-[#EBECEF]">
                  <li
                    v-for="(doc, idx) in application.submittedDocuments"
                    :key="doc.id"
                    class="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p class="text-[13.5px] font-semibold text-[#252525]">{{ doc.documentName }}</p>
                      <p class="text-[12px] text-[#6B7280]">{{ doc.fileType }} • Uploaded {{ doc.uploadDate }}</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <span
                        class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        :class="
                          doc.verificationStatus === 'Verified'
                            ? 'bg-[#F0FDF4] text-[#166534]'
                            : doc.verificationStatus === 'Correction Needed'
                              ? 'bg-[#FEF2F2] text-[#B91C1C]'
                              : 'bg-[#FFFBEB] text-[#B45309]'
                        "
                      >
                        {{ doc.verificationStatus }}
                      </span>
                      <button
                        type="button"
                        class="px-2.5 py-1 text-[11.5px] font-semibold rounded-xl border border-[#166534] text-[#166534] hover:bg-[#F0FDF4] cursor-pointer"
                        @click="toggleDocVerification(idx, 'Verified')"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        class="px-2.5 py-1 text-[11.5px] font-semibold rounded-xl border border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        @click="toggleDocVerification(idx, 'Correction Needed')"
                      >
                        Flag
                      </button>
                    </div>
                  </li>
                </ul>
              </section>
            </div>

            <!-- Right 4 Cols: Officer Decision Panel + History -->
            <div class="xl:col-span-4 space-y-6">
              <section class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-4">
                <h2 class="text-[16px] font-bold pb-3 border-b border-[#EBECEF]">
                  Officer Review Decision
                </h2>
                <div>
                  <label class="block text-[12.5px] font-semibold mb-1.5">
                    Review Remarks / Student Feedback
                  </label>
                  <textarea
                    v-model="reviewRemark"
                    rows="4"
                    placeholder="Add officer notes or correction instructions for the student..."
                    class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
                  ></textarea>
                </div>

                <div class="space-y-2">
                  <button
                    type="button"
                    class="w-full py-2.5 px-4 bg-[#166534] hover:bg-[#14532D] text-white text-[13px] font-semibold rounded-xl cursor-pointer"
                    @click="updateStatus('Approved')"
                  >
                    Approve Application
                  </button>
                  <button
                    type="button"
                    class="w-full py-2.5 px-4 bg-[#D97706] hover:bg-[#B45309] text-white text-[13px] font-semibold rounded-xl cursor-pointer"
                    @click="updateStatus('Need Correction')"
                  >
                    Request Correction
                  </button>
                  <button
                    type="button"
                    class="w-full py-2.5 px-4 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[13px] font-semibold rounded-xl cursor-pointer"
                    @click="updateStatus('Rejected')"
                  >
                    Reject Application
                  </button>
                </div>
              </section>

              <section class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-3">
                <h2 class="text-[15px] font-bold pb-2 border-b border-[#EBECEF]">
                  Application Activity Trail
                </h2>
                <ul class="space-y-2.5 text-[12.5px]">
                  <li
                    v-for="(item, idx) in application.applicationHistory"
                    :key="idx"
                    class="p-3 bg-[#FAFAFB] border border-[#EBECEF] rounded-xl"
                  >
                    <p class="font-semibold text-[#252525]">{{ item.activity }}</p>
                    <p class="text-[11.5px] text-[#6B7280] mt-0.5">
                      {{ item.actor }} • {{ item.dateTime }}
                    </p>
                  </li>
                </ul>
              </section>
            </div>
          </div>
        </template>
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
