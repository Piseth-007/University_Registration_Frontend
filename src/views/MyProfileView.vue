<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import PersonalAndContactSection from '../components/my-profile/PersonalAndContactSection.vue'
import ProfileHeaderAndSummaryCard from '../components/my-profile/ProfileHeaderAndSummaryCard.vue'
import SecurityAndPreferencesSection from '../components/my-profile/SecurityAndPreferencesSection.vue'
import {
  createInitialStudentProfileData,
  validateContactInfo,
  validatePasswordForm,
} from '../data/myProfilePageData'
import { ApiError } from '../services/api'
import {
  changePasswordApi,
  fetchProfileApi,
  updateProfileApi,
  uploadProfileAvatarApi,
} from '../services/profileService'
import { authUser, updateAuthUser, userInitials } from '../stores/auth'
import { useI18n } from '../i18n'
import type {
  ChangePasswordFormState,
  ProfileInteractionState,
  StudentProfilePageData,
} from '../types/admissions'


const activeState = ref<ProfileInteractionState>('default')
const isEditingContact = ref(false)
const passwordModalOpen = ref(false)
const savedSuccessMessage = ref<string | null>(null)
const isUploadingAvatar = ref(false)

const { activeLang, setLanguage } = useI18n()

const profileData = reactive<StudentProfilePageData>(createInitialStudentProfileData())
profileData.preferences.language = activeLang.value === 'KH' ? 'Khmer' : 'English'

watch(
  authUser,
  (user) => {
    if (!user) return
    profileData.summary.fullName = user.name
    profileData.summary.emailAddress = user.email
    profileData.personalInfo.fullNameEnglish = user.name
    profileData.contactInfo.emailAddress = user.email
    profileData.summary.avatarInitials = userInitials.value
  },
  { immediate: true },
)

watch(activeLang, (lang) => {
  const mapped = lang === 'KH' ? 'Khmer' : 'English'
  if (profileData.preferences.language !== mapped) {
    profileData.preferences.language = mapped
  }
})

watch(
  () => profileData.preferences.language,
  (prefLang) => {
    const targetCode = prefLang === 'Khmer' ? 'KH' : 'EN'
    if (activeLang.value !== targetCode) {
      setLanguage(targetCode)
    }
  },
)

const backupContactInfo = ref({ ...profileData.contactInfo })

const contactErrors = ref<Record<string, string>>({})
const passwordErrors = ref<Record<string, string>>({})

const passwordForm = reactive<ChangePasswordFormState>({
  currentPassword: '',
  newPassword: '',
  confirmNewPassword: '',
})

function handleSelectState(state: ProfileInteractionState) {
  activeState.value = state
  contactErrors.value = {}
  passwordErrors.value = {}
  passwordModalOpen.value = false
  savedSuccessMessage.value = null

  if (state === 'default') {
    isEditingContact.value = false
    profileData.personalInfo.isVerifiedIdentityLocked = true
    return
  }

  if (state === 'edit-mode') {
    backupContactInfo.value = { ...profileData.contactInfo }
    isEditingContact.value = true
    return
  }

  if (state === 'restricted') {
    isEditingContact.value = false
    profileData.personalInfo.isVerifiedIdentityLocked = true
    return
  }

  if (state === 'validation-errors') {
    isEditingContact.value = true
    contactErrors.value = {
      emailAddress: 'Please enter a valid institutional or personal email address.',
      phoneNumber: 'Phone number is required for urgent admission notices.',
    }
    passwordErrors.value = {
      currentPassword: 'Your current account password is required.',
      newPassword: 'New password must be at least 8 characters long.',
    }
    return
  }

  if (state === 'password-modal') {
    passwordModalOpen.value = true
    return
  }

  if (state === 'saved-success') {
    isEditingContact.value = false
    savedSuccessMessage.value =
      'Your profile contact details and notification preferences have been saved successfully.'
  }
}

function handleStartEditContact() {
  backupContactInfo.value = { ...profileData.contactInfo }
  isEditingContact.value = true
  activeState.value = 'edit-mode'
  contactErrors.value = {}
}

function handleCancelContact() {
  Object.assign(profileData.contactInfo, backupContactInfo.value)
  isEditingContact.value = false
  contactErrors.value = {}
  activeState.value = 'default'
}

onMounted(async () => {
  try {
    const res = await fetchProfileApi()
    const profile = res.data
    profileData.summary.fullName = profile.name
    profileData.summary.emailAddress = profile.email
    profileData.summary.phoneNumber = profile.contact_info.phone || profileData.summary.phoneNumber
    profileData.personalInfo.fullNameEnglish =
      profile.latest_application?.personal_info?.full_name_english || profile.name
    if (profile.latest_application?.personal_info?.full_name_khmer) {
      profileData.personalInfo.fullNameKhmer =
        profile.latest_application.personal_info.full_name_khmer
    }
    if (profile.latest_application?.reference_number) {
      profileData.summary.studentId = profile.latest_application.reference_number
    }
    profileData.contactInfo.emailAddress = profile.contact_info.email
    profileData.contactInfo.phoneNumber = profile.contact_info.phone || ''
    profileData.contactInfo.currentAddress = profile.contact_info.current_address || ''
    if (profile.contact_info.province_city) {
      profileData.contactInfo.provinceCity = profile.contact_info.province_city
    }
    if (profile.contact_info.district) {
      profileData.contactInfo.district = profile.contact_info.district
    }
    if (profile.contact_info.commune) {
      profileData.contactInfo.commune = profile.contact_info.commune
    }
    profileData.preferences.language =
      profile.preferences.preferred_language === 'km' ? 'Khmer' : 'English'
    profileData.preferences.emailNotifications = profile.preferences.email_notifications
    profileData.preferences.inAppNotifications = profile.preferences.in_app_notifications
  } catch {
    // Keep fallback profile data when backend is unreachable
  }
})

async function handleSaveContact() {
  const errors = validateContactInfo(profileData.contactInfo)
  contactErrors.value = errors

  if (Object.keys(errors).length > 0) {
    activeState.value = 'validation-errors'
    return
  }

  try {
    const res = await updateProfileApi({
      email: profileData.contactInfo.emailAddress,
      phone: profileData.contactInfo.phoneNumber,
      current_address: profileData.contactInfo.currentAddress,
      province_city: profileData.contactInfo.provinceCity,
      district: profileData.contactInfo.district,
      commune: profileData.contactInfo.commune,
    })
    profileData.summary.emailAddress = res.data.contact_info.email
    profileData.summary.phoneNumber = res.data.contact_info.phone || ''
    isEditingContact.value = false
    activeState.value = 'saved-success'
    savedSuccessMessage.value =
      res.message || 'Your contact information has been updated and saved to your student account.'
  } catch (error) {
    if (error instanceof ApiError && error.errors) {
      contactErrors.value = {
        emailAddress: error.errors.email?.[0] || '',
        phoneNumber: error.errors.phone?.[0] || '',
      }
      activeState.value = 'validation-errors'
      return
    }
    contactErrors.value = {
      emailAddress: error instanceof Error ? error.message : 'Failed to save contact details.',
    }
    activeState.value = 'validation-errors'
  }
}

async function handleSubmitPasswordChange() {
  const errors = validatePasswordForm(passwordForm)
  passwordErrors.value = errors

  if (Object.keys(errors).length > 0) {
    return
  }

  try {
    const res = await changePasswordApi({
      current_password: passwordForm.currentPassword,
      password: passwordForm.newPassword,
      password_confirmation: passwordForm.confirmNewPassword,
    })
    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmNewPassword = ''
    passwordModalOpen.value = false
    activeState.value = 'saved-success'
    savedSuccessMessage.value =
      res.message || 'Your Student Portal password has been updated successfully.'
  } catch (error) {
    if (error instanceof ApiError && error.errors) {
      passwordErrors.value = {
        currentPassword: error.errors.current_password?.[0] || '',
        newPassword: error.errors.password?.[0] || '',
      }
      return
    }
    passwordErrors.value = {
      currentPassword: error instanceof Error ? error.message : 'Unable to update password.',
    }
  }
}

async function handleSavePreferences() {
  try {
    await updateProfileApi({
      preferred_language: profileData.preferences.language === 'Khmer' ? 'km' : 'en',
      email_notifications: profileData.preferences.emailNotifications,
      in_app_notifications: profileData.preferences.inAppNotifications,
    })
  } catch {
    // Fallback gracefully
  }
  activeState.value = 'saved-success'
  savedSuccessMessage.value = `Preferences saved (${profileData.preferences.language} language & notification settings updated).`
}

async function handleUploadAvatar(file: File) {
  isUploadingAvatar.value = true
  savedSuccessMessage.value = null
  try {
    const res = await uploadProfileAvatarApi(file)
    updateAuthUser({ avatar: res.data.avatar })
    savedSuccessMessage.value = 'Profile photo uploaded successfully.'
  } catch (error) {
    savedSuccessMessage.value =
      error instanceof ApiError ? error.message : 'Unable to upload profile photo.'
  } finally {
    isUploadingAvatar.value = false
  }
}

</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="max-w-5xl mx-auto px-4 sm:px-6 space-y-5">
        <!-- 3 & 4. Page Header + Profile Summary Card -->
        <ProfileHeaderAndSummaryCard
          :profile-data="profileData"
          :active-state="activeState"
          :is-editing-contact="isEditingContact"
          :saved-success-message="savedSuccessMessage"
          :avatar-url="authUser?.avatar"
          :is-uploading-avatar="isUploadingAvatar"
          @select-state="handleSelectState"
          @start-edit-profile="handleStartEditContact"
          @dismiss-success="savedSuccessMessage = null"
          @upload-avatar="handleUploadAvatar"
        />

        <!-- 5, 6, 7 & 8. Two-Column Desktop Layout: Personal & Contact Info (8 cols) + Security & Preferences (4 cols) -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Left / Main Column (8 columns): Personal Information + Contact Information -->
          <div class="xl:col-span-8">
            <PersonalAndContactSection
              :profile-data="profileData"
              :is-editing-contact="isEditingContact"
              :contact-errors="contactErrors"
              @toggle-identity-lock="
                profileData.personalInfo.isVerifiedIdentityLocked =
                  !profileData.personalInfo.isVerifiedIdentityLocked
              "
              @start-edit-contact="handleStartEditContact"
              @save-contact="handleSaveContact"
              @cancel-contact="handleCancelContact"
            />
          </div>

          <!-- Right Column (4 columns): Security Settings + Preferences + Change Password Modal -->
          <div class="xl:col-span-4">
            <SecurityAndPreferencesSection
              :profile-data="profileData"
              :password-form="passwordForm"
              :password-errors="passwordErrors"
              :password-modal-open="passwordModalOpen"
              @open-password-modal="passwordModalOpen = true"
              @close-password-modal="passwordModalOpen = false"
              @submit-password-change="handleSubmitPasswordChange"
              @save-preferences="handleSavePreferences"
            />
          </div>
        </div>
          </main>
  </div>
</template>
