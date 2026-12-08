<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import DashboardFooter from '../components/dashboard/DashboardFooter.vue'
import OfficerHeaderStatsAndCharts from '../components/officer-dashboard/OfficerHeaderStatsAndCharts.vue'
import OfficerRecentApplicationsAndTasks from '../components/officer-dashboard/OfficerRecentApplicationsAndTasks.vue'
import OfficerSidebar from '../components/officer-dashboard/OfficerSidebar.vue'
import OfficerTopNav from '../components/officer-dashboard/OfficerTopNav.vue'
import {
  createInitialOfficerApplications,
  officerDropdownNotifications,
  officerProfileSummary,
  officerSidebarItems,
} from '../data/officerDashboardData'
import { logoutStudentSession, navigateTo } from '../router'
import { fetchNotificationsApi } from '../services/notificationService'
import {
  fetchAdminApplicationsApi,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import { assignedStaffFaculty, authUser, userInitials } from '../stores/auth'
import type {
  OfficerApplicationRecord,
  OfficerApplicationStatus,
  OfficerDashboardInteractionState,
  OfficerNavId,
  OfficerNotificationDropdownItem,
  OfficerStatCardItem,
  OfficerStatusDistributionItem,
} from '../types/admissions'

const activeSidebarId = ref<OfficerNavId>('dashboard')
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')

const academicYear = ref('2026–2027')
const dateFilter = ref('All Intake Dates')
const activeState = ref<OfficerDashboardInteractionState>('default')

const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)

const applications = ref<OfficerApplicationRecord[]>(createInitialOfficerApplications())
const notifications = ref<OfficerNotificationDropdownItem[]>(
  officerDropdownNotifications.map((n) => ({ ...n })),
)

function mapStatusToOfficerStatus(status: string): OfficerApplicationStatus {
  switch (status) {
    case 'under_review':
      return 'Under Review'
    case 'need_correction':
      return 'Need Correction'
    case 'approved':
      return 'Approved'
    case 'rejected':
      return 'Rejected'
    default:
      return 'Submitted'
  }
}

function mapApiToOfficerApp(app: ApiAdminApplication): OfficerApplicationRecord {
  const personal = app.personal_info as {
    full_name_english?: string
    full_name_khmer?: string
    national_id_or_passport?: string
  } | null
  const academic = app.academic_background as { bacii_grade?: string } | null
  const submittedDate = app.submitted_at || app.created_at

  return {
    id: String(app.id),
    applicationId: app.reference_number,
    studentName: personal?.full_name_english || app.user?.name || 'Applicant',
    studentNameKhmer: personal?.full_name_khmer || '',
    faculty: app.faculty?.name || assignedStaffFaculty.value,
    major: app.major?.name || 'Unassigned',
    submissionDate: submittedDate ? new Date(submittedDate).toLocaleDateString() : 'Draft',
    submissionSortKey: submittedDate || '',
    status: mapStatusToOfficerStatus(app.status),
    maskedNationalId: personal?.national_id_or_passport || '—',
    bacIIGrade: academic?.bacii_grade || '—',
    assignedReviewer: app.reviewer?.name || 'Unassigned',
  }
}

onMounted(async () => {
  try {
    const [appsRes, notifRes] = await Promise.all([
      fetchAdminApplicationsApi({ per_page: 50 }),
      fetchNotificationsApi({ per_page: 10 }),
    ])
    if (appsRes.data.length > 0) {
      applications.value = appsRes.data.map(mapApiToOfficerApp)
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
    // Keep fallback sample dashboard data if backend is offline
  }
})

const tableSearchQuery = ref('')
const statusFilter = ref('All')
const facultyFilter = ref(assignedStaffFaculty.value)
const sortDirection = ref<'newest' | 'oldest'>('newest')
const currentPage = ref(1)
const pageSize = 5

// Applications strictly scoped to this staff officer's assigned faculty
const facultyScopedApplications = computed(() =>
  applications.value.filter(
    (app) => app.faculty.toLowerCase() === assignedStaffFaculty.value.toLowerCase(),
  ),
)

const scopedStatCards = computed<OfficerStatCardItem[]>(() => {
  const list = facultyScopedApplications.value
  const total = list.length
  const submitted = list.filter((a) => a.status === 'Submitted').length
  const underReview = list.filter((a) => a.status === 'Under Review').length
  const pending = submitted + underReview
  const correction = list.filter((a) => a.status === 'Need Correction').length
  const approved = list.filter((a) => a.status === 'Approved').length
  const pct = total > 0 ? Math.round((approved / total) * 100) : 0

  return [
    {
      id: 'stat-total',
      label: 'Faculty Applications',
      value: String(total),
      trendText: `${assignedStaffFaculty.value} (${academicYear.value})`,
      icon: 'total',
      accentTone: 'burgundy',
    },
    {
      id: 'stat-pending',
      label: 'Pending Review',
      value: String(pending),
      trendText: `${submitted} Submitted • ${underReview} Under Review`,
      icon: 'pending',
      accentTone: 'amber',
    },
    {
      id: 'stat-correction',
      label: 'Need Correction',
      value: String(correction),
      trendText: 'Awaiting applicant re-upload',
      icon: 'correction',
      accentTone: 'orange',
    },
    {
      id: 'stat-approved',
      label: 'Approved Applications',
      value: String(approved),
      trendText: `${pct}% of ${assignedStaffFaculty.value} intake`,
      icon: 'approved',
      accentTone: 'green',
    },
  ]
})

const scopedStatusDistribution = computed<OfficerStatusDistributionItem[]>(() => {
  const list = facultyScopedApplications.value
  const total = Math.max(1, list.length)
  const statuses: Array<{ status: OfficerStatusDistributionItem['status']; colorHex: string }> = [
    { status: 'Approved', colorHex: '#166534' },
    { status: 'Submitted', colorHex: '#781D2B' },
    { status: 'Under Review', colorHex: '#B43E52' },
    { status: 'Need Correction', colorHex: '#D97706' },
    { status: 'Rejected', colorHex: '#991B1B' },
  ]
  return statuses.map((s) => {
    const count = list.filter((a) => a.status === s.status).length
    return {
      status: s.status,
      count,
      percentage: Math.round((count / total) * 1000) / 10,
      colorHex: s.colorHex,
    }
  })
})

const scopedMajorBreakdown = computed(() => {
  const counts = new Map<string, number>()
  for (const app of facultyScopedApplications.value) {
    counts.set(app.major, (counts.get(app.major) ?? 0) + 1)
  }
  const entries = Array.from(counts.entries()).map(([majorName, count]) => ({
    majorName,
    count,
  }))
  const maxScale = Math.max(1, ...entries.map((e) => e.count))
  return entries.map((e) => ({ ...e, maxScale }))
})

const isEmptyApplicationsDemo = ref(false)
const isNoPendingTasksDemo = ref(false)
const statusActionToast = ref<string | null>(null)

const activeSectionLabel = computed(() => {
  const found = officerSidebarItems.find((item) => item.id === activeSidebarId.value)
  return found ? found.label.replace(/^\d+\.\s*/, '') : 'Admission Dashboard'
})

const filteredApplications = computed(() => {
  const combinedQuery = (
    tableSearchQuery.value.trim() || globalSearchQuery.value.trim()
  ).toLowerCase()

  const list = facultyScopedApplications.value.filter((app) => {
    const matchesStatus =
      statusFilter.value === 'All' || app.status === statusFilter.value
    const matchesSearch =
      !combinedQuery ||
      app.applicationId.toLowerCase().includes(combinedQuery) ||
      app.studentName.toLowerCase().includes(combinedQuery) ||
      app.faculty.toLowerCase().includes(combinedQuery) ||
      app.major.toLowerCase().includes(combinedQuery)

    return matchesStatus && matchesSearch
  })

  return [...list].sort((a, b) =>
    sortDirection.value === 'newest'
      ? b.submissionSortKey.localeCompare(a.submissionSortKey)
      : a.submissionSortKey.localeCompare(b.submissionSortKey),
  )
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredApplications.value.length / pageSize)),
)

const paginatedApplications = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredApplications.value.slice(start, start + pageSize)
})

function handleSelectState(state: OfficerDashboardInteractionState) {
  activeState.value = state
  isEmptyApplicationsDemo.value = false
  isNoPendingTasksDemo.value = false
  notificationDropdownOpen.value = false
  profileDropdownOpen.value = false

  if (state === 'default') {
    handleResetTableFilters()
    return
  }

  if (state === 'empty-applications') {
    isEmptyApplicationsDemo.value = true
    return
  }

  if (state === 'no-pending-tasks') {
    isNoPendingTasksDemo.value = true
    return
  }

  if (state === 'filtered-table') {
    statusFilter.value = 'Need Correction'
    facultyFilter.value = 'All Faculties'
    currentPage.value = 1
    return
  }

  if (state === 'notification-dropdown') {
    notificationDropdownOpen.value = true
    return
  }

  if (state === 'profile-dropdown') {
    profileDropdownOpen.value = true
  }
}

function handleResetTableFilters() {
  isEmptyApplicationsDemo.value = false
  tableSearchQuery.value = ''
  globalSearchQuery.value = ''
  statusFilter.value = 'All'
  facultyFilter.value = 'All Faculties'
  sortDirection.value = 'newest'
  currentPage.value = 1
}

function handleUpdateRecordStatus(recordId: string, newStatus: OfficerApplicationStatus) {
  const target = applications.value.find((a) => a.id === recordId)
  if (!target) return
  target.status = newStatus
  statusActionToast.value = `Updated ${target.applicationId} (${target.studentName}) to "${newStatus}".`
}

function handleMarkAllNotificationsRead() {
  notifications.value.forEach((n) => {
    n.unread = false
  })
}

function handleSelectModule(moduleId: OfficerNavId) {
  if (moduleId === 'dashboard') {
    navigateTo('/officer-dashboard')
    return
  }
  if (moduleId === 'applications') {
    navigateTo('/officer-applications')
    return
  }
  if (moduleId === 'document-verification') {
    navigateTo('/officer-documents')
    return
  }
  if (moduleId === 'admission-decisions') {
    navigateTo('/officer-decisions')
    return
  }
  if (moduleId === 'notifications') {
    navigateTo('/officer-notifications')
    return
  }
  if (moduleId === 'my-profile') {
    navigateTo('/officer-profile')
    return
  }
  activeSidebarId.value = moduleId
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#252525] flex flex-col lg:flex-row">
    <!-- 2. Left Sidebar (1. Dashboard highlighted as active) -->
    <OfficerSidebar
      :items="officerSidebarItems"
      :active-id="activeSidebarId"
      :mobile-open="mobileSidebarOpen"
      :officer-id="officerProfileSummary.officerId"
      @select="handleSelectModule"
      @close-mobile="mobileSidebarOpen = false"
      @logout="logoutStudentSession()"
    />

    <!-- Right Content Area: Top Nav + Main Dashboard + Footer -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- 2. Top Navigation Bar -->
      <OfficerTopNav
        :officer-name="authUser?.name || officerProfileSummary.officerName"
        :role-title="authUser?.role?.description || officerProfileSummary.roleTitle"
        :officer-id="officerProfileSummary.officerId"
        :avatar-initials="authUser ? userInitials : officerProfileSummary.avatarInitials"
        :active-section-label="activeSectionLabel"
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
        @mark-all-notifications-read="handleMarkAllNotificationsRead"
        @select-nav="handleSelectModule"
        @logout="logoutStudentSession()"
      />

      <!-- Main Staff Administration Workspace (Desktop 1440px Frame) -->
      <main class="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1440px] w-full mx-auto space-y-6">
        <!-- Contextual Module Notice when switching sidebar tabs (Applications, Document Verification, etc.) -->
        <div
          v-if="activeSidebarId !== 'dashboard'"
          class="bg-[#FDF7F8] border border-[#EBCFD4] rounded-[4px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]"
        >
          <div class="flex items-center gap-2 text-[#252525]">
            <span class="w-2 h-2 rounded-full bg-[#781D2B]"></span>
            <span>
              Staff Module Active:
              <strong class="text-[#781D2B]">{{ activeSectionLabel }}</strong>
            </span>
          </div>
          <button
            type="button"
            class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
            @click="activeSidebarId = 'dashboard'"
          >
            Return to Admission Dashboard →
          </button>
        </div>

        <!-- Status Action Toast -->
        <div
          v-if="statusActionToast"
          role="status"
          class="bg-[#F0FDF4] border border-[#BBF7D0] rounded-[4px] px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-[#166534] font-semibold"
        >
          <span>{{ statusActionToast }}</span>
          <button
            type="button"
            class="text-[12px] underline cursor-pointer"
            @click="statusActionToast = null"
          >
            Dismiss
          </button>
        </div>

        <!-- 3, 4 & 5. Dashboard Header + Application Statistics + Application Analytics Charts -->
        <OfficerHeaderStatsAndCharts
          v-model:academic-year="academicYear"
          v-model:date-filter="dateFilter"
          :active-state="activeState"
          :assigned-faculty="assignedStaffFaculty"
          :stat-cards="scopedStatCards"
          :status-distribution="scopedStatusDistribution"
          :total-count="facultyScopedApplications.length"
          :major-breakdown="scopedMajorBreakdown"
          @select-state="handleSelectState"
        />

        <!-- 6, 7, 8 & 9. Recent Applications Table + Pending Tasks + Recent Activities + Quick Actions -->
        <OfficerRecentApplicationsAndTasks
          :paginated-applications="paginatedApplications"
          :total-filtered-count="filteredApplications.length"
          :current-page="currentPage"
          :total-pages="totalPages"
          v-model:table-search-query="tableSearchQuery"
          v-model:status-filter="statusFilter"
          v-model:faculty-filter="facultyFilter"
          v-model:sort-direction="sortDirection"
          :active-state="activeState"
          :is-empty-applications-demo="isEmptyApplicationsDemo"
          :is-no-pending-tasks-demo="isNoPendingTasksDemo"
          @change-page="currentPage = $event"
          @reset-filters="handleResetTableFilters"
          @select-module="handleSelectModule"
          @update-record-status="handleUpdateRecordStatus"
        />
      </main>

      <!-- Staff Footer -->
      <DashboardFooter />
    </div>
  </div>
</template>
