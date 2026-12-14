<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import CheckboxCheck from '../components/common/CheckboxCheck.vue'
import { useI18n } from '../i18n'
import { ApiError } from '../services/api'
import {
  changePasswordApi,
  fetchProfileApi,
  updateProfileApi,
  uploadProfileAvatarApi,
} from '../services/profileService'
import {
  assignedStaffFaculty,
  authUser,
  officerBadgeCode,
  updateAuthUser,
  userInitials,
} from '../stores/auth'

const { activeLang, setLanguage } = useI18n()

const isLoading = ref(true)

const fullName = ref(authUser.value?.name || '')
const email = ref(authUser.value?.email || '')
const phone = ref('')
const preferredLanguage = ref<'en' | 'km'>(activeLang.value === 'KH' ? 'km' : 'en')

watch(activeLang, (lang) => {
  const mapped: 'en' | 'km' = lang === 'KH' ? 'km' : 'en'
  if (preferredLanguage.value !== mapped) {
    preferredLanguage.value = mapped
  }
})

watch(preferredLanguage, (pref) => {
  const target = pref === 'km' ? 'KH' : 'EN'
  if (activeLang.value !== target) {
    setLanguage(target)
  }
})
const emailNotifications = ref(true)
const inAppNotifications = ref(true)

const avatarInputRef = ref<HTMLInputElement | null>(null)
const isUploadingAvatar = ref(false)
const avatarError = ref('')

const isSavingProfile = ref(false)
const profileMessage = ref('')
const profileError = ref('')

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const isChangingPassword = ref(false)
const passwordMessage = ref('')
const passwordError = ref('')

onMounted(async () => {
  try {
    const res = await fetchProfileApi()
    fullName.value = res.data.name
    email.value = res.data.email
    phone.value = res.data.contact_info?.phone || ''
    preferredLanguage.value = activeLang.value === 'KH' ? 'km' : 'en'
    emailNotifications.value = Boolean(res.data.preferences?.email_notifications ?? true)
    inAppNotifications.value = Boolean(res.data.preferences?.in_app_notifications ?? true)
    if (res.data.avatar !== undefined) {
      updateAuthUser({ avatar: res.data.avatar })
    }
  } catch (error) {
    profileError.value =
      error instanceof ApiError ? error.message : 'Unable to load profile details.'
  } finally {
    isLoading.value = false
  }
})

function triggerAvatarPicker() {
  avatarInputRef.value?.click()
}

async function handleAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  avatarError.value = ''
  profileMessage.value = ''
  isUploadingAvatar.value = true
  try {
    const res = await uploadProfileAvatarApi(file)
    updateAuthUser({ avatar: res.data.avatar })
    profileMessage.value = 'Profile photo uploaded successfully.'
  } catch (error) {
    avatarError.value =
      error instanceof ApiError ? error.message : 'Unable to upload profile photo.'
  } finally {
    isUploadingAvatar.value = false
    input.value = ''
  }
}

async function handleSaveProfile() {
  isSavingProfile.value = true
  profileMessage.value = ''
  profileError.value = ''
  try {
    const res = await updateProfileApi({
      name: fullName.value.trim(),
      email: email.value.trim(),
      phone: phone.value.trim() || null,
      preferred_language: preferredLanguage.value,
      email_notifications: emailNotifications.value,
      in_app_notifications: inAppNotifications.value,
    })
    updateAuthUser({
      name: res.data.name,
      email: res.data.email,
    })
    profileMessage.value = 'Profile updated successfully.'
  } catch (error) {
    profileError.value =
      error instanceof ApiError ? error.message : 'Unable to save profile.'
  } finally {
    isSavingProfile.value = false
  }
}

async function handleChangePassword() {
  passwordMessage.value = ''
  passwordError.value = ''
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = 'New password and confirmation do not match.'
    return
  }
  isChangingPassword.value = true
  try {
    await changePasswordApi({
      current_password: currentPassword.value,
      password: newPassword.value,
      password_confirmation: confirmPassword.value,
    })
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordMessage.value = 'Password updated successfully.'
  } catch (error) {
    passwordError.value =
      error instanceof ApiError ? error.message : 'Unable to change password.'
  } finally {
    isChangingPassword.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Profile Summary Header with Avatar Upload -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
      <div class="flex flex-col sm:flex-row sm:items-center gap-5">
        <div class="relative w-20 h-20 rounded-2xl bg-[#781D2B] text-white text-[24px] font-bold flex items-center justify-center shrink-0 overflow-hidden border-2 border-[#E2E4E9]">
          <img
            v-if="authUser?.avatar"
            :src="authUser.avatar"
            :alt="authUser?.name || 'Profile Photo'"
            class="w-full h-full object-cover"
          />
          <span v-else>{{ userInitials }}</span>
        </div>

        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-[22px] font-bold text-[#252525]">
              {{ authUser?.name || 'Admission Officer' }}
            </h1>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FDF2F4] text-[#781D2B]">
              {{ officerBadgeCode }}
            </span>
          </div>
          <p class="text-[13.5px] text-[#6B7280] mt-0.5">
            {{ authUser?.role?.description || 'Admission Officer' }}
            <template v-if="authUser?.role?.name !== 'admin'">
              • Assigned Scope: <strong class="text-[#252525]">{{ assignedStaffFaculty }}</strong>
            </template>
          </p>
          <p v-if="avatarError" class="text-[12px] text-[#991B1B] mt-1">{{ avatarError }}</p>
        </div>
      </div>

      <div class="shrink-0">
        <input
          ref="avatarInputRef"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          class="hidden"
          @change="handleAvatarSelected"
        />
        <button
          type="button"
          :disabled="isUploadingAvatar"
          class="px-4 py-2.5 rounded-xl border border-[#E2E4E9] bg-[#F5F6F8] hover:border-[#781D2B] hover:text-[#781D2B] text-[13px] font-semibold text-[#252525] transition-colors cursor-pointer disabled:opacity-50"
          @click="triggerAvatarPicker"
        >
          {{ isUploadingAvatar ? 'Uploading…' : 'Upload Profile Photo' }}
        </button>
        <p class="text-[11px] text-[#6B7280] mt-1 text-left sm:text-right">
          JPG, PNG, or WEBP • Max 2MB
        </p>
      </div>
    </section>

    <div v-if="isLoading" class="bg-white rounded-2xl border border-[#E2E4E9] p-8 text-center text-[#6B7280]">
      Loading profile…
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Profile & Notification Preferences -->
      <form
        class="bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-4"
        @submit.prevent="handleSaveProfile"
      >
        <h2 class="text-[16px] font-bold text-[#252525] pb-3 border-b border-[#EBECEF]">
          Account Details &amp; Preferences
        </h2>

        <div v-if="profileMessage" class="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[12.5px] font-semibold">
          {{ profileMessage }}
        </div>
        <div v-if="profileError" class="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12.5px]">
          {{ profileError }}
        </div>

        <div class="space-y-3 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Full Name</label>
            <input v-model="fullName" required class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Email Address</label>
            <input v-model="email" type="email" required class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Phone Number</label>
            <input v-model="phone" placeholder="+855 ..." class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Preferred Language</label>
            <select v-model="preferredLanguage" class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]">
              <option value="en">English</option>
              <option value="km">Khmer (ខ្មែរ)</option>
            </select>
          </div>
          <div class="pt-1 space-y-2">
            <label class="flex items-center gap-2.5 cursor-pointer">
              <CheckboxCheck v-model="inAppNotifications" size="sm" />
              <span class="text-[#374151]">Enable in-app portal alerts</span>
            </label>
            <label class="flex items-center gap-2.5 cursor-pointer">
              <CheckboxCheck v-model="emailNotifications" size="sm" />
              <span class="text-[#374151]">Enable email notifications</span>
            </label>
          </div>
        </div>

        <div class="pt-2">
          <button
            type="submit"
            :disabled="isSavingProfile"
            class="px-5 py-2.5 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold hover:bg-[#5E1621] disabled:opacity-50 cursor-pointer"
          >
            {{ isSavingProfile ? 'Saving…' : 'Save Profile Changes' }}
          </button>
        </div>
      </form>

      <!-- Security / Password Change -->
      <form
        class="bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-4"
        @submit.prevent="handleChangePassword"
      >
        <h2 class="text-[16px] font-bold text-[#252525] pb-3 border-b border-[#EBECEF]">
          Security &amp; Password
        </h2>

        <div v-if="passwordMessage" class="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[12.5px] font-semibold">
          {{ passwordMessage }}
        </div>
        <div v-if="passwordError" class="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12.5px]">
          {{ passwordError }}
        </div>

        <div class="space-y-3 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Current Password</label>
            <input v-model="currentPassword" type="password" required class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">New Password</label>
            <input v-model="newPassword" type="password" required minlength="8" class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Confirm New Password</label>
            <input v-model="confirmPassword" type="password" required minlength="8" class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none" />
          </div>
        </div>

        <div class="pt-2">
          <button
            type="submit"
            :disabled="isChangingPassword"
            class="px-5 py-2.5 rounded-xl bg-[#252525] text-white text-[13px] font-semibold hover:bg-[#111827] disabled:opacity-50 cursor-pointer"
          >
            {{ isChangingPassword ? 'Updating…' : 'Update Password' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
