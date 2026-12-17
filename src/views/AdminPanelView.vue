<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import AdminAuditLogsSection from '../components/admin/AdminAuditLogsSection.vue'
import AdminProgramsSection from '../components/admin/AdminProgramsSection.vue'
import AdminReportsSection from '../components/admin/AdminReportsSection.vue'
import AdminSettingsSection from '../components/admin/AdminSettingsSection.vue'
import AdminUsersSection from '../components/admin/AdminUsersSection.vue'
import DashboardFooter from '../components/dashboard/DashboardFooter.vue'
import OfficerSidebar from '../components/officer-dashboard/OfficerSidebar.vue'
import OfficerTopNav from '../components/officer-dashboard/OfficerTopNav.vue'
import OfficerProfileView from './OfficerProfileView.vue'
import { officerSidebarItems } from '../data/officerDashboardData'
import { formatLocaleDate, formatLocaleDateTime, t } from '../i18n'
import { logoutStudentSession, navigateTo, useRoute } from '../router'
import { ApiError } from '../services/api'
import {
  fetchNotificationsApi,
  markAllNotificationsReadApi,
} from '../services/notificationService'
import {
  fetchAdminApplicationsApi,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import {
  fetchFacultiesApi,
  fetchMajorsApi,
  type ApiFaculty,
  type ApiMajor,
} from '../services/programService'
import { authUser, officerBadgeCode, userInitials } from '../stores/auth'
import {
  officerSidebarCollapsed,
  toggleOfficerSidebarCollapsed,
} from '../stores/officerPortal'
import type {
  OfficerManagedApplicationRecord,
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const { path } = useRoute()

function getSectionFromPath(currentPath: string): OfficerNavId {
  if (currentPath === '/admin/programs') return 'admin-programs'
  if (currentPath === '/admin/users') return 'admin-users'
  if (currentPath === '/admin/settings') return 'admin-settings'
  if (currentPath === '/admin/audit') return 'admin-audit'
  if (currentPath === '/admin/profile') return 'my-profile'
  return 'reports'
}

const activeSidebarId = ref<OfficerNavId>(getSectionFromPath(path.value))
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)
const rawNotifications = ref<
  Array<{ id: string; title: string; created_at?: string | null; unread: boolean }>
>([])

const notifications = computed<OfficerNotificationDropdownItem[]>(() =>
  rawNotifications.value.map((n) => ({
    id: n.id,
    title: n.title,
    timestamp: formatLocaleDateTime(
      n.created_at,
      { dateStyle: 'short', timeStyle: 'short' },
      t('Recently'),
    ),
    unread: n.unread,
  })),
)

watch(path, (nextPath) => {
  activeSidebarId.value = getSectionFromPath(nextPath)
})

const activeSectionLabel = computed(() => {
  switch (activeSidebarId.value) {
    case 'admin-programs':
      return 'Faculties & Majors'
    case 'admin-users':
      return 'Staff & Student Users'
    case 'reports':
      return 'University Reports'
    case 'admin-settings':
      return 'Intake & Publishing'
    case 'admin-audit':
      return 'Audit Logs'
    case 'my-profile':
      return 'Admin Profile & Security'
    default:
      return 'System Administration'
  }
})

// --- Shared Live Data (Faculties, Majors, Applications, Notifications) ---
const faculties = ref<ApiFaculty[]>([])
const majors = ref<ApiMajor[]>([])
const isLoadingCatalog = ref(false)
const catalogError = ref('')
const allApplications = ref<OfficerManagedApplicationRecord[]>([])

async function loadCatalog(force = false) {
  isLoadingCatalog.value = true
  catalogError.value = ''
  try {
    const [facRes, majRes] = await Promise.all([
      fetchFacultiesApi({ include_inactive: true }, force),
      fetchMajorsApi({ include_inactive: true }, force),
    ])
    faculties.value = facRes.data
    majors.value = majRes.data
  } catch (error) {
    catalogError.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to load faculties and majors from API.'
  } finally {
    isLoadingCatalog.value = false
  }
}

async function loadApplicationsAndNotifications() {
  try {
    const [appsRes, notifRes] = await Promise.all([
      fetchAdminApplicationsApi({ per_page: 100 }),
      fetchNotificationsApi({ per_page: 10 }),
    ])

    allApplications.value = appsRes.data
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
      const submittedDate = app.submitted_at || app.created_at
      const mappedStatus =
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
        faculty: app.faculty?.name || 'Unassigned',
        major: app.major?.name || 'Unassigned',
        submissionDate: submittedDate ? formatLocaleDate(submittedDate) : 'Draft',
        submissionSortKey: submittedDate || '',
        status: mappedStatus,
        assignedOfficer: app.reviewer?.name || 'Unassigned',
        submittedDocuments: [],
        applicationHistory: [],
      }
    })

    rawNotifications.value = notifRes.data.map((n) => ({
      id: String(n.id),
      title: n.title,
      created_at: n.created_at,
      unread: n.unread,
    }))
  } catch {
    // Keep empty arrays if backend is unreachable
  }
}

async function handleMarkAllNotificationsRead() {
  rawNotifications.value.forEach((n) => {
    n.unread = false
  })
  try {
    await markAllNotificationsReadApi()
  } catch {
    // Ignore network failure on read-all
  }
}

function handleSelectModule(id: OfficerNavId) {
  if (id === 'admin-programs') {
    navigateTo('/admin/programs')
    return
  }
  if (id === 'admin-users') {
    navigateTo('/admin/users')
    return
  }
  if (id === 'reports') {
    navigateTo('/admin/reports')
    return
  }
  if (id === 'admin-settings') {
    navigateTo('/admin/settings')
    return
  }
  if (id === 'admin-audit') {
    navigateTo('/admin/audit')
    return
  }
  if (id === 'my-profile') {
    navigateTo('/admin/profile')
    return
  }
  if (id === 'dashboard') {
    navigateTo('/officer-dashboard')
    return
  }
  if (id === 'applications') {
    navigateTo('/officer-applications')
    return
  }
  activeSidebarId.value = 'reports'
}

onMounted(() => {
  void loadCatalog()
  void loadApplicationsAndNotifications()
})
</script>

<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#252525] flex flex-col lg:flex-row">
    <OfficerSidebar
      :items="officerSidebarItems"
      :active-id="activeSidebarId"
      :mobile-open="mobileSidebarOpen"
      :collapsed="officerSidebarCollapsed"
      :officer-id="officerBadgeCode"
      @select="handleSelectModule"
      @close-mobile="mobileSidebarOpen = false"
      @logout="logoutStudentSession()"
    />

    <div class="flex-1 flex flex-col min-w-0">
      <OfficerTopNav
        :officer-name="authUser?.name || 'System Administrator'"
        :role-title="authUser?.role?.description || 'System Administrator'"
        :officer-id="officerBadgeCode"
        :avatar-initials="authUser ? userInitials : 'AD'"
        :avatar-url="authUser?.avatar"
        :active-section-label="activeSectionLabel"
        :sidebar-collapsed="officerSidebarCollapsed"
        v-model:global-search-query="globalSearchQuery"
        :notifications="notifications"
        :notification-dropdown-open="notificationDropdownOpen"
        :profile-dropdown-open="profileDropdownOpen"
        @open-mobile-sidebar="mobileSidebarOpen = true"
        @toggle-sidebar-collapse="toggleOfficerSidebarCollapsed"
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

      <main class="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1440px] w-full mx-auto space-y-6">
        <!-- 1. FACULTIES & MAJORS -->
        <AdminProgramsSection
          v-if="activeSidebarId === 'admin-programs'"
          :faculties="faculties"
          :majors="majors"
          :is-loading="isLoadingCatalog"
          :initial-error="catalogError"
          @refresh="loadCatalog(true)"
        />

        <!-- 2. STAFF & STUDENT USERS -->
        <AdminUsersSection
          v-else-if="activeSidebarId === 'admin-users'"
          :faculties="faculties"
          :all-applications="allApplications"
        />

        <!-- 3. UNIVERSITY OVERVIEW & REPORTS -->
        <AdminReportsSection
          v-else-if="activeSidebarId === 'reports'"
          :faculties="faculties"
          :majors="majors"
          :all-applications="allApplications"
          :is-loading-catalog="isLoadingCatalog"
          :catalog-error="catalogError"
          :global-search-query="globalSearchQuery"
          @refresh-catalog="loadCatalog(true)"
        />

        <!-- 4. INTAKE & SYSTEM SETTINGS -->
        <AdminSettingsSection v-else-if="activeSidebarId === 'admin-settings'" />

        <!-- 5. ADMIN PROFILE & AVATAR -->
        <OfficerProfileView v-else-if="activeSidebarId === 'my-profile'" />

        <!-- 6. SYSTEM AUDIT LOGS -->
        <AdminAuditLogsSection v-else />
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
