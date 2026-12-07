<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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

function handleSaveDraft() {
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  stepCompleted.value = false
}

function handlePrevious() {
  navigateTo('/dashboard')
}

function handleContinue() {
  const errors = validatePersonalInfoForm(form)
  fieldErrors.value = errors

  if (Object.keys(errors).length === 0) {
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
