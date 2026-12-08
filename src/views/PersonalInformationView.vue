<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import ApplicationStepBanner from '../components/personal-info/ApplicationStepBanner.vue'
import ContactInformationCard from '../components/personal-info/ContactInformationCard.vue'
import FamilyInformationCard from '../components/personal-info/FamilyInformationCard.vue'
import PersonalDetailsCard from '../components/personal-info/PersonalDetailsCard.vue'
import PersonalInfoFormActions from '../components/personal-info/PersonalInfoFormActions.vue'
import {
  createEmptyPersonalInfoPayload,
  personalInfoStepIndicator,
} from '../data/personalInfoPageData'
import { navigateTo } from '../router'
import {
  getOrCreateCurrentApplicationApi,
  updatePersonalInfoApi,
} from '../services/applicationService'
import type {
  DashboardNavId,
  PersonalInformationFormPayload,
} from '../types/admissions'
import { validatePersonalInfoForm } from '../utils/helpers'

const activeSidebarId = ref<DashboardNavId>('personal-info')

const form = reactive<PersonalInformationFormPayload>(createEmptyPersonalInfoPayload())
const fieldErrors = ref<Partial<Record<keyof PersonalInformationFormPayload, string>>>({})
const previewValidation = ref(false)
const draftSavedAt = ref<string | null>(null)
const stepCompleted = ref(false)
const currentApplicationId = ref<number | null>(null)

function buildApiPayload(saveAsDraft: boolean) {
  return {
    save_as_draft: saveAsDraft,
    full_name_khmer: form.fullNameKhmer || null,
    full_name_english: form.fullNameEnglish || null,
    gender: form.gender || null,
    date_of_birth: form.dateOfBirth || null,
    nationality: form.nationality || null,
    place_of_birth: form.placeOfBirth || null,
    national_id_or_passport: form.nationalIdOrPassport || null,
    email: form.email || null,
    phone: form.phone || null,
    current_address: form.currentAddress || null,
    province_city: form.provinceCity || null,
    district_khan: form.districtKhan || null,
    commune_sangkat: form.communeSangkat || null,
    village: form.village || null,
    father_full_name: form.fatherFullName || null,
    father_occupation: form.fatherOccupation || null,
    mother_full_name: form.motherFullName || null,
    mother_occupation: form.motherOccupation || null,
    emergency_contact_name: form.emergencyContactName || null,
    emergency_contact_phone: form.emergencyContactPhone || null,
  }
}

onMounted(async () => {
  try {
    const app = await getOrCreateCurrentApplicationApi()
    currentApplicationId.value = app.id
    const info = app.personal_info
    if (info) {
      form.fullNameKhmer = info.full_name_khmer || ''
      form.fullNameEnglish = info.full_name_english || ''
      form.gender = (info.gender as PersonalInformationFormPayload['gender']) || ''
      form.dateOfBirth = info.date_of_birth ? info.date_of_birth.slice(0, 10) : ''
      form.nationality = info.nationality || ''
      form.placeOfBirth = info.place_of_birth || ''
      form.nationalIdOrPassport = info.national_id_or_passport || ''
      form.email = info.email || ''
      form.phone = info.phone || ''
      form.currentAddress = info.current_address || ''
      form.provinceCity = info.province_city || ''
      form.districtKhan = info.district_khan || ''
      form.communeSangkat = info.commune_sangkat || ''
      form.village = info.village || ''
      form.fatherFullName = info.father_full_name || ''
      form.fatherOccupation = info.father_occupation || ''
      form.motherFullName = info.mother_full_name || ''
      form.motherOccupation = info.mother_occupation || ''
      form.emergencyContactName = info.emergency_contact_name || ''
      form.emergencyContactPhone = info.emergency_contact_phone || ''
    }
  } catch {
    // Keep empty form when offline
  }
})

watch(previewValidation, (enabled) => {
  if (enabled) {
    fieldErrors.value = validatePersonalInfoForm(form)
    stepCompleted.value = false
  } else {
    fieldErrors.value = {}
  }
})

const errorCount = computed(() => Object.keys(fieldErrors.value).length)

function handleUpdateField(field: keyof PersonalInformationFormPayload, value: string) {
  ;(form[field] as string) = value
  stepCompleted.value = false
  if (fieldErrors.value[field]) {
    const next = { ...fieldErrors.value }
    delete next[field]
    fieldErrors.value = next
  }
}

async function handleSaveDraft() {
  try {
    const appId = currentApplicationId.value ?? (await getOrCreateCurrentApplicationApi()).id
    currentApplicationId.value = appId
    await updatePersonalInfoApi(appId, buildApiPayload(true))
  } catch {
    // Keep local timestamp even if offline
  }
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  stepCompleted.value = false
}

function handlePrevious() {
  navigateTo('/dashboard')
}

async function handleContinue() {
  const errors = validatePersonalInfoForm(form)
  fieldErrors.value = errors

  if (Object.keys(errors).length === 0) {
    try {
      const appId = currentApplicationId.value ?? (await getOrCreateCurrentApplicationApi()).id
      currentApplicationId.value = appId
      await updatePersonalInfoApi(appId, buildApiPayload(false))
    } catch {
      // Proceed gracefully if offline
    }
    stepCompleted.value = true
    const now = new Date()
    draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    navigateTo('/academic-background')
  } else {
    stepCompleted.value = false
  }
}

function handleSidebarSelect(id: DashboardNavId) {
  if (id === 'dashboard') {
    navigateTo('/dashboard')
    return
  }
  if (id === 'academic-background') {
    navigateTo('/academic-background')
    return
  }
  if (id === 'faculty-major') {
    navigateTo('/faculty-major')
    return
  }
  if (id === 'documents') {
    navigateTo('/documents')
    return
  }
  if (id === 'my-application' || id === 'review-submit') {
    navigateTo('/my-application')
    return
  }
  if (id === 'examination') {
    navigateTo('/examination')
    return
  }
  if (id === 'results') {
    navigateTo('/examination-results')
    return
  }
  if (id === 'notifications') {
    navigateTo('/notifications')
    return
  }
  if (id === 'my-profile' || id === 'profile-settings') {
    navigateTo('/my-profile')
    return
  }
  if (id === 'help-support') {
    navigateTo('/help-support')
    return
  }
  activeSidebarId.value = id
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 2. Application Progress (Step 1 of 5 — Personal Information Active) -->
        <ApplicationStepBanner
          :steps="personalInfoStepIndicator"
          :current-step-number="1"
          :preview-validation="previewValidation"
          @select-step="handleSidebarSelect"
          @toggle-validation-preview="previewValidation = !previewValidation"
        />

        <!-- Application Form Sections -->
        <form class="space-y-6" novalidate @submit.prevent="handleContinue">
          <!-- 3. Personal Details Card -->
          <PersonalDetailsCard
            :form="form"
            :errors="fieldErrors"
            @update-field="handleUpdateField"
          />

          <!-- 4. Contact Information Card -->
          <ContactInformationCard
            :form="form"
            :errors="fieldErrors"
            @update-field="handleUpdateField"
          />

          <!-- 5. Family Information Card -->
          <FamilyInformationCard
            :form="form"
            :errors="fieldErrors"
            @update-field="handleUpdateField"
          />

          <!-- 6. Form Actions (Save Draft, Previous, Continue to Academic Background) -->
          <PersonalInfoFormActions
            :draft-saved-at="draftSavedAt"
            :step-completed="stepCompleted"
            :error-count="errorCount"
            @save-draft="handleSaveDraft"
            @previous="handlePrevious"
            @continue="handleContinue"
          />
        </form>
          </main>
  </div>
</template>
