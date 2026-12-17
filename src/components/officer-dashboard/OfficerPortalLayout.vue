<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import DashboardFooter from '../dashboard/DashboardFooter.vue'
import OfficerSidebar from './OfficerSidebar.vue'
import OfficerTopNav from './OfficerTopNav.vue'
import { officerSidebarItems } from '../../data/officerDashboardData'
import { formatLocaleDateTime, t } from '../../i18n'
import { logoutStudentSession, navigateTo, useRoute } from '../../router'
import {
  fetchNotificationsApi,
  markAllNotificationsReadApi,
} from '../../services/notificationService'
import { fetchOfficerDashboardApi } from '../../services/officerApplicationService'
import { authUser, officerBadgeCode, userInitials } from '../../stores/auth'
import {
  officerGlobalSearchQuery,
  officerHeaderRefreshTick,
  officerSidebarCollapsed,
  toggleOfficerSidebarCollapsed,
} from '../../stores/officerPortal'
import type {
  OfficerNavId,
  OfficerNotificationDropdownItem,
  OfficerSidebarItem,
} from '../../types/admissions'

const { path } = useRoute()

const mobileSidebarOpen = ref(false)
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

const activeNav = computed<OfficerNavId>(() => {
  const p = path.value
  if (p === '/officer-applications' || p === '/officer-application-detail') return 'applications'
  if (p === '/officer-decisions') return 'admission-decisions'
  if (p === '/officer-examinations') return 'examinations'
  if (p === '/officer-support') return 'support-tickets'
  if (p === '/officer-notifications') return 'notifications'
  if (p === '/officer-profile') return 'my-profile'
  return 'dashboard'
})

const sectionLabel = computed<string>(() => {
  const p = path.value
  if (p === '/officer-applications') return 'Application Management'
  if (p === '/officer-application-detail') return 'Application Dossier & Verification'
  if (p === '/officer-decisions') return 'Admission Decisions'
  if (p === '/officer-examinations') return 'Entrance Examinations'
  if (p === '/officer-support') return 'Student Support Desk'
  if (p === '/officer-notifications') return 'Staff Notifications'
  if (p === '/officer-profile') return 'Officer Profile'
  return 'Admission Dashboard'
})

const badgeCounts = ref({
  pendingApplications: 0,
  pendingDocuments: 0,
  openTickets: 0,
  unreadNotifications: 0,
})

const sidebarItemsWithLiveBadges = computed<OfficerSidebarItem[]>(() =>
  officerSidebarItems.map((item) => {
    if (item.id === 'applications' && badgeCounts.value.pendingApplications > 0) {
      return { ...item, badge: String(badgeCounts.value.pendingApplications) }
    }
    if (item.id === 'support-tickets' && badgeCounts.value.openTickets > 0) {
      return { ...item, badge: String(badgeCounts.value.openTickets) }
    }
    if (item.id === 'notifications' && badgeCounts.value.unreadNotifications > 0) {
      return { ...item, badge: String(badgeCounts.value.unreadNotifications) }
    }
    return { ...item, badge: undefined }
  }),
)

async function refreshHeaderData() {
  const [notifResult, dashResult] = await Promise.allSettled([
    fetchNotificationsApi({ per_page: 10 }),
    fetchOfficerDashboardApi(),
  ])

  if (notifResult.status === 'fulfilled') {
    rawNotifications.value = notifResult.value.data.map((n) => ({
      id: String(n.id),
      title: n.title,
      created_at: n.created_at,
      unread: n.unread,
    }))
    badgeCounts.value.unreadNotifications = notifResult.value.summary?.unread_count ?? 0
  }

  if (dashResult.status === 'fulfilled') {
    const d = dashResult.value.data
    badgeCounts.value.pendingApplications = d.applications.pending_review ?? 0
    badgeCounts.value.pendingDocuments = d.documents.pending ?? 0
    badgeCounts.value.openTickets = d.open_support_tickets ?? 0
    if (typeof d.unread_notifications === 'number') {
      badgeCounts.value.unreadNotifications = d.unread_notifications
    }
  }
}

async function handleMarkAllRead() {
  rawNotifications.value.forEach((n) => {
    n.unread = false
  })
  badgeCounts.value.unreadNotifications = 0
  try {
    await markAllNotificationsReadApi()
  } catch {
    // Ignore transient failure
  }
}

function handleSelectNav(id: OfficerNavId) {
  if (id === 'dashboard') navigateTo('/officer-dashboard')
  else if (id === 'applications') navigateTo('/officer-applications')
  else if (id === 'admission-decisions') navigateTo('/officer-decisions')
  else if (id === 'examinations') navigateTo('/officer-examinations')
  else if (id === 'support-tickets') navigateTo('/officer-support')
  else if (id === 'notifications') navigateTo('/officer-notifications')
  else if (id === 'my-profile') navigateTo('/officer-profile')
}

watch(officerHeaderRefreshTick, () => {
  void refreshHeaderData()
})

watch(path, () => {
  notificationDropdownOpen.value = false
  profileDropdownOpen.value = false
  mobileSidebarOpen.value = false
})

onMounted(() => {
  void refreshHeaderData()
})
</script>

<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#252525] flex flex-col lg:flex-row">
    <OfficerSidebar
      :items="sidebarItemsWithLiveBadges"
      :active-id="activeNav"
      :mobile-open="mobileSidebarOpen"
      :collapsed="officerSidebarCollapsed"
      :officer-id="officerBadgeCode"
      @select="handleSelectNav"
      @close-mobile="mobileSidebarOpen = false"
      @logout="logoutStudentSession()"
    />

    <div class="flex-1 flex flex-col min-w-0">
      <OfficerTopNav
        :officer-name="authUser?.name || 'Admission Officer'"
        :role-title="authUser?.role?.description || 'Admission Officer'"
        :officer-id="officerBadgeCode"
        :avatar-initials="userInitials"
        :avatar-url="authUser?.avatar"
        :active-section-label="sectionLabel"
        academic-year="2026-2027"
        :sidebar-collapsed="officerSidebarCollapsed"
        v-model:global-search-query="officerGlobalSearchQuery"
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
        @mark-all-notifications-read="handleMarkAllRead"
        @select-nav="handleSelectNav"
        @logout="logoutStudentSession()"
      />

      <main class="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-7 py-6 space-y-6">
        <slot />
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
