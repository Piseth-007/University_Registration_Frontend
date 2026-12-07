<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import PersonalAndContactSection from '../components/my-profile/PersonalAndContactSection.vue'
import ProfileHeaderAndSummaryCard from '../components/my-profile/ProfileHeaderAndSummaryCard.vue'
import SecurityAndPreferencesSection from '../components/my-profile/SecurityAndPreferencesSection.vue'
import {
  createInitialStudentProfileData,
  validateContactInfo,
  validatePasswordForm,
} from '../data/myProfilePageData'
import { authUser, userInitials } from '../stores/auth'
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

function handleSaveContact() {
  const errors = validateContactInfo(profileData.contactInfo)
  contactErrors.value = errors

  if (Object.keys(errors).length > 0) {
    activeState.value = 'validation-errors'
    return
  }

  profileData.summary.emailAddress = profileData.contactInfo.emailAddress
  profileData.summary.phoneNumber = profileData.contactInfo.phoneNumber
  isEditingContact.value = false
  activeState.value = 'saved-success'
  savedSuccessMessage.value =
    'Your contact information has been updated and saved to your student account.'
}

function handleSubmitPasswordChange() {
  const errors = validatePasswordForm(passwordForm)
  passwordErrors.value = errors

  if (Object.keys(errors).length > 0) {
    return
  }

  passwordForm.currentPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmNewPassword = ''
  passwordModalOpen.value = false
  activeState.value = 'saved-success'
  savedSuccessMessage.value =
    'Your Student Portal password has been updated successfully.'
}

function handleSavePreferences() {
  activeState.value = 'saved-success'
  savedSuccessMessage.value = `Preferences saved (${profileData.preferences.language} language & notification settings updated).`
}

</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 3 & 4. Page Header + Profile Summary Card -->
        <ProfileHeaderAndSummaryCard
          :profile-data="profileData"
          :active-state="activeState"
          :is-editing-contact="isEditingContact"
          :saved-success-message="savedSuccessMessage"
          @select-state="handleSelectState"
          @start-edit-profile="handleStartEditContact"
          @dismiss-success="savedSuccessMessage = null"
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
