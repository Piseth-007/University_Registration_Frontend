<script setup lang="ts">
import { computed } from 'vue'
import NotificationBadge from '../common/NotificationBadge.vue'
import NumberPopIn from '../common/NumberPopIn.vue'
import SlidingTabs from '../common/SlidingTabs.vue'
import { adminSidebarItems } from '../../data/officerDashboardData'
import { navigateTo, useRoute } from '../../router'
import { assignedStaffFaculty, userRoleName } from '../../stores/auth'
import type { OfficerNavId, OfficerSidebarItem } from '../../types/admissions'

defineProps<{
  items: OfficerSidebarItem[]
  activeId: OfficerNavId
  mobileOpen: boolean
  officerId: string
}>()

const emit = defineEmits<{
  (e: 'select', id: OfficerNavId): void
  (e: 'close-mobile'): void
  (e: 'logout'): void
}>()

const { path } = useRoute()

const isAdmin = computed(
  () => userRoleName.value === 'admin' || path.value.startsWith('/admin'),
)

function handleSelect(id: OfficerNavId) {
  emit('select', id)
  emit('close-mobile')

  if (id === 'dashboard') {
    navigateTo('/officer-dashboard')
  } else if (id === 'applications') {
    navigateTo('/officer-applications')
  } else if (id === 'admission-decisions') {
    navigateTo('/officer-decisions')
  } else if (id === 'examinations') {
    navigateTo('/officer-examinations')
  } else if (id === 'support-tickets') {
    navigateTo('/officer-support')
  } else if (id === 'notifications') {
    navigateTo('/officer-notifications')
  } else if (id === 'my-profile') {
    navigateTo('/officer-profile')
  } else if (id === 'admin-programs') {
    navigateTo('/admin/programs')
  } else if (id === 'admin-users' || id === 'student-directory') {
    navigateTo('/admin/users')
  } else if (id === 'reports') {
    navigateTo('/admin/reports')
  } else if (id === 'admin-settings') {
    navigateTo('/admin/settings')
  } else if (id === 'admin-audit') {
    navigateTo('/admin/audit')
  }
}
</script>

<template>
  <!-- Mobile Backdrop Overlay -->
  <div
    v-if="mobileOpen"
    class="fixed inset-0 bg-black/40 z-40 lg:hidden transition-opacity"
    aria-hidden="true"
    @click="emit('close-mobile')"
  ></div>

  <!-- Staff Administration Sidebar (Fixed on viewport) -->
  <aside
    aria-label="Admission Officer Sidebar Navigation"
    class="fixed lg:sticky lg:top-0 inset-y-0 left-0 z-40 w-[276px] h-screen shrink-0 bg-white border-r border-[#E2E4E9] flex flex-col justify-between transition-transform duration-200 ease-in-out lg:translate-x-0 overflow-hidden"
    :class="mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'"
  >
    <!-- Top Section: University Brand & 8 Staff Navigation Items -->
    <div class="flex-1 flex flex-col min-h-0">
      <!-- University Logo & Staff Portal Header -->
      <div
        class="px-5 h-16 border-b border-[#E2E4E9] flex items-center justify-between gap-3 shrink-0"
      >
        <a
          :href="isAdmin ? '/admin/reports' : '/officer-dashboard'"
          class="flex items-center gap-3 min-w-0"
          @click.prevent="handleSelect(isAdmin ? 'reports' : 'dashboard')"
        >
          <img
            src="/images/rupp-logo.png"
            alt="University Logo"
            class="w-10 h-10 object-contain shrink-0"
          />
          <div class="min-w-0">
            <span class="khmer-title block text-[10.5px] text-[#781D2B] leading-tight truncate">
              ប្រព័ន្ធគ្រប់គ្រងការចុះឈ្មោះចូលរៀន
            </span>
            <span
              class="block text-[13px] font-bold tracking-[0.01em] text-[#252525] leading-snug truncate"
            >
              University Registration System
            </span>
            
          </div>
        </a>

        <!-- Close button on mobile -->
        <button
          type="button"
          class="lg:hidden p-1.5 text-[#6B7280] hover:text-[#252525] rounded-lg cursor-pointer"
          aria-label="Close sidebar"
          @click="emit('close-mobile')"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>

      <!-- Navigation Section Label -->
      <div class="px-5 pt-4 pb-2 shrink-0">
        <span class="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6B7280]">
          {{ isAdmin ? 'System Administration' : 'Staff Operations Menu' }}
        </span>
      </div>

      <!-- Sidebar Links: Admin sees ONLY Admin items; Staff sees ONLY Staff items -->
      <SlidingTabs
        as="nav"
        :model-value="`${isAdmin ? 'admin' : 'staff'}:${activeId}`"
        indicator-class="bg-[#781D2B] rounded-xl shadow-xs"
        :aria-label="isAdmin ? 'System Admin Navigation' : 'Admission Officer Navigation'"
        class="px-3 pb-4 flex flex-col gap-1 flex-1 overflow-y-auto"
      >
        <template v-if="!isAdmin">
          <button
            v-for="item in items"
            :key="item.id"
            type="button"
            class="t-tab w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-colors cursor-pointer text-left"
            :class="
              activeId === item.id
                ? 'text-white font-semibold'
                : 'text-[#252525] font-medium hover:bg-[#F5F6F8] hover:text-[#781D2B]'
            "
            :aria-current="activeId === item.id ? 'page' : undefined"
            @click="handleSelect(item.id)"
          >
          <span class="flex items-center gap-3 min-w-0">
            <!-- 1. Dashboard -->
            <svg
              v-if="item.id === 'dashboard'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <rect width="7" height="9" x="3" y="3" rx="1" />
              <rect width="7" height="5" x="14" y="3" rx="1" />
              <rect width="7" height="9" x="14" y="12" rx="1" />
              <rect width="7" height="5" x="3" y="16" rx="1" />
            </svg>

            <!-- 2. Applications -->
            <svg
              v-else-if="item.id === 'applications'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
              <path d="M14 2v4a2 2 0 0 0 2 2h4" />
              <path d="M10 9H8" />
              <path d="M16 13H8" />
              <path d="M16 17H8" />
            </svg>

            <!-- 3. Document Verification -->
            <svg
              v-else-if="item.id === 'document-verification'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4" />
              <path d="M14 2v4a2 2 0 0 0 2 2h4" />
              <path d="m3 15 2 2 4-4" />
            </svg>

            <!-- 4. Admission Decisions -->
            <svg
              v-else-if="item.id === 'admission-decisions'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <circle cx="12" cy="8" r="6" />
              <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
            </svg>

            <!-- Examinations -->
            <svg
              v-else-if="item.id === 'examinations'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>

            <!-- Support Tickets -->
            <svg
              v-else-if="item.id === 'support-tickets'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>

            <!-- 5. Student Directory -->
            <svg
              v-else-if="item.id === 'student-directory'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>

            <!-- 6. Reports -->
            <svg
              v-else-if="item.id === 'reports'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M3 3v18h18" />
              <path d="M18 17V9" />
              <path d="M13 17V5" />
              <path d="M8 17v-3" />
            </svg>

            <!-- 7. Notifications -->
            <svg
              v-else-if="item.id === 'notifications'"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>

            <!-- 8. My Profile -->
            <svg
              v-else
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="shrink-0"
            >
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>

            <span class="truncate">{{ item.label }}</span>
          </span>

          <NotificationBadge>
            <span
              v-if="item.badge"
              class="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              :class="
                activeId === item.id
                  ? 'bg-white/20 text-white'
                  : 'bg-[#F5F6F8] text-[#781D2B] border border-[#E2E4E9]'
              "
            >
              <NumberPopIn :value="item.badge" />
            </span>
          </NotificationBadge>
        </button>
        </template>

        <!-- Admin-Only Menu (No Staff Duplication) -->
        <template v-else>
          <button
            v-for="adminItem in adminSidebarItems"
            :key="adminItem.id"
            type="button"
            class="t-tab w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-colors cursor-pointer text-left"
            :class="
              activeId === adminItem.id
                ? 'text-white font-semibold'
                : 'text-[#252525] font-medium hover:bg-[#F5F6F8] hover:text-[#781D2B]'
            "
            :aria-current="activeId === adminItem.id ? 'page' : undefined"
            @click="handleSelect(adminItem.id)"
          >
              <span class="flex items-center gap-3 min-w-0">
                <!-- Faculties & Majors -->
                <svg
                  v-if="adminItem.id === 'admin-programs'"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="shrink-0"
                >
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>

                <!-- Staff & Student Users -->
                <svg
                  v-else-if="adminItem.id === 'admin-users'"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="shrink-0"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>

                <!-- University Reports -->
                <svg
                  v-else-if="adminItem.id === 'reports'"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="shrink-0"
                >
                  <line x1="18" x2="18" y1="20" y2="10" />
                  <line x1="12" x2="12" y1="20" y2="4" />
                  <line x1="6" x2="6" y1="20" y2="14" />
                </svg>

                <!-- Intake & Publishing -->
                <svg
                  v-else-if="adminItem.id === 'admin-settings'"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="shrink-0"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>

                <!-- Audit Logs -->
                <svg
                  v-else
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="shrink-0"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                  <path d="m9 12 2 2 4-4" />
                </svg>

                <span class="truncate">{{ adminItem.label }}</span>
              </span>
            </button>
        </template>
      </SlidingTabs>
    </div>

    <!-- Bottom Section: Officer Credential Badge, Switch to Student Portal & 9. Logout -->
    <div class="p-3 border-t border-[#E8EAEF] bg-[#FAFAFB] shrink-0 space-y-2">
      <div class="px-3 py-2.5 rounded-xl bg-white border border-[#E5E7EB]">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold uppercase tracking-[0.08em] text-[#781D2B]">
            {{ isAdmin ? 'System Administrator' : 'Authorized Officer ID' }}
          </span>
          <span class="text-[10px] font-semibold text-[#166534]">
            {{ isAdmin ? 'Admin' : 'Verified Staff' }}
          </span>
        </div>
        <span class="block text-[12.5px] font-bold text-[#252525] mt-0.5">
          {{ officerId }}
        </span>
        <span
          v-if="!isAdmin"
          class="block text-[11px] font-medium text-[#781D2B] mt-1 pt-1 border-t border-[#F0F1F4] truncate"
          :title="assignedStaffFaculty"
        >
          {{ assignedStaffFaculty }}
        </span>
      </div>

      <!-- Logout -->
      <button
        type="button"
        class="w-full flex items-center gap-3 px-3.5 py-2.25 rounded-xl text-[13.5px] font-semibold text-[#781D2B] hover:bg-[#FDF2F4] transition-colors cursor-pointer"
        @click="emit('logout')"
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="shrink-0"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" x2="9" y1="12" y2="12" />
        </svg>
        <span>Logout</span>
      </button>
    </div>
  </aside>
</template>
