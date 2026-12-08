<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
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
  changePasswordApi,
  fetchProfileApi,
  updateProfileApi,
} from '../services/profileService'
import { assignedStaffFaculty, authUser, userInitials } from '../stores/auth'
import type {
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const activeSidebarId = ref<OfficerNavId>('my-profile')
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)
const notifications = ref<OfficerNotificationDropdownItem[]>(
  officerDropdownNotifications.map((n) => ({ ...n })),
)

const profileForm = reactive({
  name: authUser.value?.name || officerProfileSummary.officerName,
  email: authUser.value?.email || 'staff.science@rupp.edu.kh',
  officeLocation: 'Building A, Room 204',
  phoneExtension: '+855 23 883 640',
  emailAlerts: true,
  resubmissionAlerts: true,
})

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const saveToast = ref('')
const passwordError = ref('')

onMounted(async () => {
  try {
    const res = await fetchProfileApi()
    profileForm.name = res.data.name
    profileForm.email = res.data.email
    if (res.data.contact_info.phone) {
      profileForm.phoneExtension = res.data.contact_info.phone
    }
    if (res.data.contact_info.current_address) {
      profileForm.officeLocation = res.data.contact_info.current_address
    }
    profileForm.emailAlerts = res.data.preferences.email_notifications
    profileForm.resubmissionAlerts = res.data.preferences.in_app_notifications
  } catch {
    // Keep fallback profile values if offline
  }
})

async function handleSaveProfile() {
  try {
    await updateProfileApi({
      name: profileForm.name,
      email: profileForm.email,
      phone: profileForm.phoneExtension,
      current_address: profileForm.officeLocation,
      email_notifications: profileForm.emailAlerts,
      in_app_notifications: profileForm.resubmissionAlerts,
    })
    saveToast.value = 'Officer profile & notification preferences saved.'
  } catch (error) {
    saveToast.value =
      error instanceof Error ? error.message : 'Unable to save officer profile.'
  }
  setTimeout(() => {
    saveToast.value = ''
  }, 3000)
}

async function handleChangePassword() {
  passwordError.value = ''
  if (!passwordForm.currentPassword || passwordForm.newPassword.length < 8) {
    passwordError.value = 'Enter your current password and a new password of at least 8 characters.'
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = 'New password and confirmation do not match.'
    return
  }
  try {
    await changePasswordApi({
      current_password: passwordForm.currentPassword,
      password: passwordForm.newPassword,
      password_confirmation: passwordForm.confirmPassword,
    })
    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
    saveToast.value = 'Password updated successfully.'
    setTimeout(() => {
      saveToast.value = ''
    }, 3000)
  } catch (error) {
    passwordError.value =
      error instanceof Error ? error.message : 'Unable to update password.'
  }
}

function handleSelectNav(id: OfficerNavId) {
  if (id === 'dashboard') navigateTo('/officer-dashboard')
  else if (id === 'applications') navigateTo('/officer-applications')
  else if (id === 'document-verification') navigateTo('/officer-documents')
  else if (id === 'admission-decisions') navigateTo('/officer-decisions')
  else if (id === 'notifications') navigateTo('/officer-notifications')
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
        active-section-label="My Profile"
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
        <div class="bg-white border border-[#E2E4E9] border-l-4 border-l-[#781D2B] rounded-[4px] p-5 flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-full bg-[#781D2B] text-white font-bold text-[18px] flex items-center justify-center">
              {{ authUser ? userInitials : officerProfileSummary.avatarInitials }}
            </div>
            <div>
              <h1 class="text-[20px] font-bold text-[#252525]">
                {{ profileForm.name }}
              </h1>
              <p class="text-[13px] text-[#555555]">
                {{ authUser?.role?.description || 'Admission Officer' }} •
                <strong class="text-[#781D2B]">{{ assignedStaffFaculty }}</strong>
              </p>
            </div>
          </div>
          <span class="px-3 py-1 rounded-[3px] text-[12px] font-semibold bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]">
            Verified Staff Account
          </span>
        </div>

        <div
          v-if="saveToast"
          role="status"
          class="bg-[#F0FDF4] border border-[#BBF7D0] rounded-[4px] px-4 py-3 text-[13px] text-[#166534] font-semibold"
        >
          {{ saveToast }}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- Profile & Preferences -->
          <form class="bg-white border border-[#E2E4E9] rounded-[4px] p-6 space-y-4" @submit.prevent="handleSaveProfile">
            <h2 class="text-[16px] font-bold pb-2 border-b border-[#EBECEF]">
              Officer Profile &amp; Preferences
            </h2>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Full Name</label>
              <input
                v-model="profileForm.name"
                type="text"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
              />
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Institutional Email</label>
              <input
                v-model="profileForm.email"
                type="email"
                disabled
                class="w-full px-3 py-2 text-[13px] bg-[#F5F6F8] text-[#6B7280] border border-[#E2E4E9] rounded-[3px]"
              />
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Assigned Faculty (Managed by Admin)</label>
              <input
                :value="assignedStaffFaculty"
                type="text"
                disabled
                class="w-full px-3 py-2 text-[13px] bg-[#F5F6F8] text-[#781D2B] font-semibold border border-[#E2E4E9] rounded-[3px]"
              />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-[12.5px] font-semibold mb-1">Office Room</label>
                <input
                  v-model="profileForm.officeLocation"
                  type="text"
                  class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
                />
              </div>
              <div>
                <label class="block text-[12.5px] font-semibold mb-1">Phone Extension</label>
                <input
                  v-model="profileForm.phoneExtension"
                  type="text"
                  class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
                />
              </div>
            </div>
            <div class="space-y-2 pt-1">
              <label class="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <input v-model="profileForm.emailAlerts" type="checkbox" class="w-4 h-4 accent-[#781D2B]" />
                <span>Email me when new applications arrive in {{ assignedStaffFaculty }}</span>
              </label>
              <label class="flex items-center gap-2.5 text-[13px] cursor-pointer">
                <input v-model="profileForm.resubmissionAlerts" type="checkbox" class="w-4 h-4 accent-[#781D2B]" />
                <span>Notify immediately when students re-upload corrected documents</span>
              </label>
            </div>
            <button
              type="submit"
              class="px-5 py-2.5 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13px] font-semibold rounded-[3px] cursor-pointer"
            >
              Save Profile
            </button>
          </form>

          <!-- Security / Password -->
          <form class="bg-white border border-[#E2E4E9] rounded-[4px] p-6 space-y-4" @submit.prevent="handleChangePassword">
            <h2 class="text-[16px] font-bold pb-2 border-b border-[#EBECEF]">
              Account Security
            </h2>
            <div
              v-if="passwordError"
              class="p-3 rounded-[3px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]"
            >
              {{ passwordError }}
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Current Password</label>
              <input
                v-model="passwordForm.currentPassword"
                type="password"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
              />
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">New Password</label>
              <input
                v-model="passwordForm.newPassword"
                type="password"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
              />
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Confirm New Password</label>
              <input
                v-model="passwordForm.confirmPassword"
                type="password"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
              />
            </div>
            <button
              type="submit"
              class="px-5 py-2.5 bg-[#252525] hover:bg-[#111111] text-white text-[13px] font-semibold rounded-[3px] cursor-pointer"
            >
              Update Password
            </button>
          </form>
        </div>
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
