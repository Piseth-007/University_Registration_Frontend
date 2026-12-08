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
import { logoutStudentSession, navigateTo } from '../router'
import {
  fetchNotificationsApi,
  markAllNotificationsReadApi,
} from '../services/notificationService'
import { assignedStaffFaculty, authUser, userInitials } from '../stores/auth'
import type {
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const activeSidebarId = ref<OfficerNavId>('notifications')
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)

const notifications = ref<OfficerNotificationDropdownItem[]>(
  officerDropdownNotifications.map((n) => ({ ...n })),
)

const activeFilter = ref<'all' | 'unread'>('all')

const filteredNotifications = computed(() => {
  const q = globalSearchQuery.value.trim().toLowerCase()
  return notifications.value.filter((n) => {
    const matchTab = activeFilter.value === 'all' || n.unread
    const matchSearch =
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.timestamp.toLowerCase().includes(q)
    return matchTab && matchSearch
  })
})

onMounted(async () => {
  try {
    const res = await fetchNotificationsApi({ per_page: 50 })
    notifications.value = res.data.map((n) => ({
      id: String(n.id),
      title: n.title,
      timestamp: n.created_at
        ? new Date(n.created_at).toLocaleString(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : 'Recently',
      unread: n.unread,
    }))
  } catch {
    // Keep fallback sample notifications when backend is unreachable
  }
})

function markAllRead() {
  notifications.value.forEach((n) => {
    n.unread = false
  })
  void markAllNotificationsReadApi().catch(() => {})
}

function handleSelectNav(id: OfficerNavId) {
  if (id === 'dashboard') navigateTo('/officer-dashboard')
  else if (id === 'applications') navigateTo('/officer-applications')
  else if (id === 'document-verification') navigateTo('/officer-documents')
  else if (id === 'admission-decisions') navigateTo('/officer-decisions')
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
        active-section-label="Notifications"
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
        @mark-all-notifications-read="markAllRead"
        @select-nav="handleSelectNav"
        @logout="logoutStudentSession()"
      />

      <main class="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1440px] w-full mx-auto space-y-6">
        <div class="bg-white border border-[#E2E4E9] rounded-[4px] divide-y divide-[#EBECEF]">
          <article
            v-for="item in filteredNotifications"
            :key="item.id"
            class="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
            :class="item.unread ? 'bg-[#FDF7F8]/60' : 'bg-white'"
          >
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <span
                  v-if="item.unread"
                  class="w-2 h-2 rounded-full bg-[#781D2B]"
                  aria-label="Unread"
                ></span>
                <h2 class="text-[14.5px] font-bold text-[#252525]">{{ item.title }}</h2>
                <span class="text-[11.5px] text-[#6B7280]">• {{ item.timestamp }}</span>
              </div>
              <p class="text-[12.5px] text-[#6B7280]">
                {{ assignedStaffFaculty }} Queue Notification
              </p>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                class="px-3 py-1.5 text-[12px] font-semibold rounded-[3px] border border-[#D1D5DB] hover:border-[#781D2B] hover:text-[#781D2B] cursor-pointer"
                @click="navigateTo('/officer-applications')"
              >
                Open Queue →
              </button>
              <button
                type="button"
                class="px-3 py-1.5 text-[12px] font-semibold text-[#6B7280] hover:text-[#252525] cursor-pointer"
                @click="item.unread = !item.unread"
              >
                {{ item.unread ? 'Mark Read' : 'Mark Unread' }}
              </button>
            </div>
          </article>

          <div
            v-if="filteredNotifications.length === 0"
            class="p-10 text-center text-[13.5px] text-[#6B7280]"
          >
            No notifications to display.
          </div>
        </div>
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
