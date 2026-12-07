<script setup lang="ts">
import { computed, ref } from 'vue'
import DashboardFooter from '../components/dashboard/DashboardFooter.vue'
import OfficerSidebar from '../components/officer-dashboard/OfficerSidebar.vue'
import OfficerTopNav from '../components/officer-dashboard/OfficerTopNav.vue'
import { createInitialManagedApplications } from '../data/officerApplicationManagementData'
import {
  officerDropdownNotifications,
  officerProfileSummary,
  officerSidebarItems,
} from '../data/officerDashboardData'
import { logoutStudentSession, navigateTo } from '../router'
import { assignedStaffFaculty, authUser, userInitials } from '../stores/auth'
import type {
  OfficerApplicationStatus,
  OfficerManagedApplicationRecord,
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const activeSidebarId = ref<OfficerNavId>('admission-decisions')
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)
const notifications = ref<OfficerNotificationDropdownItem[]>(
  officerDropdownNotifications.map((n) => ({ ...n })),
)

const records = ref<OfficerManagedApplicationRecord[]>(createInitialManagedApplications())
const statusFilter = ref<'All' | OfficerApplicationStatus>('All')
const decisionNotes = ref<Record<string, string>>({})
const decisionToast = ref('')

const facultyRecords = computed(() =>
  records.value.filter(
    (r) => r.faculty.toLowerCase() === assignedStaffFaculty.value.toLowerCase(),
  ),
)

const filteredRecords = computed(() => {
  const q = globalSearchQuery.value.trim().toLowerCase()
  return facultyRecords.value.filter((r) => {
    const matchStatus = statusFilter.value === 'All' || r.status === statusFilter.value
    const matchQuery =
      !q ||
      r.applicationId.toLowerCase().includes(q) ||
      r.studentName.toLowerCase().includes(q) ||
      r.major.toLowerCase().includes(q)
    return matchStatus && matchQuery
  })
})

const decisionStats = computed(() => {
  const list = facultyRecords.value
  return {
    ready: list.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length,
    approved: list.filter((r) => r.status === 'Approved').length,
    correction: list.filter((r) => r.status === 'Need Correction').length,
    rejected: list.filter((r) => r.status === 'Rejected').length,
  }
})

function setDecision(record: OfficerManagedApplicationRecord, status: OfficerApplicationStatus) {
  record.status = status
  const note = decisionNotes.value[record.applicationId]?.trim()
  record.applicationHistory.unshift({
    dateTime: new Date().toLocaleString(),
    activity: note ? `Status set to ${status} — ${note}` : `Status set to ${status}`,
    actor: authUser.value?.name || officerProfileSummary.officerName,
  })
  decisionToast.value = `Decision recorded: ${record.studentName} (${record.applicationId}) → ${status}.`
  setTimeout(() => {
    decisionToast.value = ''
  }, 3500)
}

function handleSelectNav(id: OfficerNavId) {
  if (id === 'dashboard') navigateTo('/officer-dashboard')
  else if (id === 'applications') navigateTo('/officer-applications')
  else if (id === 'document-verification') navigateTo('/officer-documents')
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
        active-section-label="Admission Decisions"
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

        <div
          v-if="decisionToast"
          role="status"
          class="bg-[#F0FDF4] border border-[#BBF7D0] rounded-[4px] px-4 py-3 text-[13px] text-[#166534] font-semibold"
        >
          {{ decisionToast }}
        </div>

        <!-- 4 Decision KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Awaiting Decision</span>
            <p class="text-[26px] font-bold text-[#781D2B] mt-1">{{ decisionStats.ready }}</p>
          </div>
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Approved</span>
            <p class="text-[26px] font-bold text-[#166534] mt-1">{{ decisionStats.approved }}</p>
          </div>
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Need Correction</span>
            <p class="text-[26px] font-bold text-[#D97706] mt-1">{{ decisionStats.correction }}</p>
          </div>
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-4">
            <span class="text-[11px] font-bold uppercase text-[#6B7280]">Rejected</span>
            <p class="text-[26px] font-bold text-[#B91C1C] mt-1">{{ decisionStats.rejected }}</p>
          </div>
        </div>

        <!-- Decision Cards List -->
        <div class="space-y-4">
          <article
            v-for="record in filteredRecords"
            :key="record.applicationId"
            class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div class="space-y-1.5 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-[12px] font-bold text-[#781D2B]">
                  {{ record.applicationId }}
                </span>
                <span
                  class="px-2 py-0.5 rounded-[3px] text-[11px] font-semibold"
                  :class="
                    record.status === 'Approved'
                      ? 'bg-[#F0FDF4] text-[#166534]'
                      : record.status === 'Rejected'
                        ? 'bg-[#FEF2F2] text-[#B91C1C]'
                        : record.status === 'Need Correction'
                          ? 'bg-[#FFFBEB] text-[#B45309]'
                          : 'bg-[#FDF2F4] text-[#781D2B]'
                  "
                >
                  {{ record.status }}
                </span>
                <span class="text-[12px] text-[#6B7280]">Submitted {{ record.submissionDate }}</span>
              </div>

              <h2 class="text-[16px] font-bold text-[#252525]">
                {{ record.studentName }}
              </h2>
              <p class="text-[13px] text-[#555555]">
                <strong>{{ record.major }}</strong> • {{ record.faculty }} • Grade: {{ record.gpaOrGrade }}
              </p>
              <p v-if="record.applicationHistory[0]" class="text-[12px] text-[#6B7280]">
                Latest: {{ record.applicationHistory[0].activity }} ({{ record.applicationHistory[0].actor }})
              </p>
            </div>

            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[460px]">
              <input
                v-model="decisionNotes[record.applicationId]"
                type="text"
                placeholder="Decision remark (optional)..."
                class="flex-1 px-3 py-2 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px]"
              />
              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  class="px-3 py-2 bg-[#166534] hover:bg-[#14532D] text-white text-[12px] font-semibold rounded-[3px] cursor-pointer"
                  @click="setDecision(record, 'Approved')"
                >
                  Approve
                </button>
                <button
                  type="button"
                  class="px-3 py-2 bg-[#D97706] hover:bg-[#B45309] text-white text-[12px] font-semibold rounded-[3px] cursor-pointer"
                  @click="setDecision(record, 'Need Correction')"
                >
                  Correction
                </button>
                <button
                  type="button"
                  class="px-3 py-2 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12px] font-semibold rounded-[3px] cursor-pointer"
                  @click="setDecision(record, 'Rejected')"
                >
                  Reject
                </button>
              </div>
            </div>
          </article>

          <div
            v-if="filteredRecords.length === 0"
            class="bg-white border border-[#E2E4E9] rounded-[4px] p-10 text-center text-[13.5px] text-[#6B7280]"
          >
            No applications in {{ assignedStaffFaculty }} match the selected filter.
          </div>
        </div>
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
