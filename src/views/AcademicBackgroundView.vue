<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AcademicBackgroundFormActions from '../components/academic-background/AcademicBackgroundFormActions.vue'
import HighSchoolExaminationCard from '../components/academic-background/HighSchoolExaminationCard.vue'
import HighSchoolInformationCard from '../components/academic-background/HighSchoolInformationCard.vue'
import PreviousEducationCard from '../components/academic-background/PreviousEducationCard.vue'
import ApplicationStepBanner from '../components/personal-info/ApplicationStepBanner.vue'
import {
  academicBackgroundStepIndicator,
  createEmptyAcademicBackgroundPayload,
} from '../data/academicBackgroundPageData'
import { navigateTo } from '../router'
import {
  getOrCreateCurrentApplicationApi,
  updateAcademicBackgroundApi,
} from '../services/applicationService'
import type {
  AcademicBackgroundFormPayload,
  DashboardNavId,
} from '../types/admissions'
import { validateAcademicBackgroundForm } from '../utils/helpers'

const activeSidebarId = ref<DashboardNavId>('academic-background')

const form = reactive<AcademicBackgroundFormPayload>(createEmptyAcademicBackgroundPayload())
const fieldErrors = ref<Partial<Record<keyof AcademicBackgroundFormPayload, string>>>({})
const previewValidation = ref(false)
const draftSavedAt = ref<string | null>(null)
const stepCompleted = ref(false)
const currentApplicationId = ref<number | null>(null)

function buildAcademicPayload(saveAsDraft: boolean) {
  return {
    save_as_draft: saveAsDraft,
    high_school_name_khmer: form.highSchoolNameKhmer || null,
    high_school_name_english: form.highSchoolNameEnglish || null,
    province_city: form.provinceCity || null,
    district_khan: form.districtKhan || null,
    school_type: form.schoolType || null,
    graduation_year: form.graduationYear || null,
    examination_status: form.examinationStatus || null,
    examination_year: form.examinationYear || null,
    examination_center: form.examinationCenter || null,
    candidate_number: form.candidateNumber || null,
    total_examination_score: form.totalExaminationScore ? Number(form.totalExaminationScore) : null,
    grade_result: form.gradeResult || null,
    highest_education_level: form.highestEducationLevel || null,
    previous_institution: form.previousInstitution || null,
    additional_qualifications: form.additionalQualifications || null,
  }
}

onMounted(async () => {
  try {
    const app = await getOrCreateCurrentApplicationApi()
    currentApplicationId.value = app.id
    const bg = app.academic_background
    if (bg) {
      form.highSchoolNameKhmer = bg.high_school_name_khmer || ''
      form.highSchoolNameEnglish = bg.high_school_name_english || ''
      form.provinceCity = bg.province_city || ''
      form.districtKhan = bg.district_khan || ''
      form.schoolType =
        (bg.school_type as AcademicBackgroundFormPayload['schoolType']) || ''
      form.graduationYear = bg.graduation_year || ''
      form.examinationStatus =
        (bg.examination_status as AcademicBackgroundFormPayload['examinationStatus']) || 'Passed'
      form.examinationYear = bg.examination_year || ''
      form.examinationCenter = bg.examination_center || ''
      form.candidateNumber = bg.candidate_number || ''
      form.totalExaminationScore =
        bg.total_examination_score !== null && bg.total_examination_score !== undefined
          ? String(bg.total_examination_score)
          : ''
      form.gradeResult = bg.grade_result || ''
      form.highestEducationLevel = bg.highest_education_level || ''
      form.previousInstitution = bg.previous_institution || ''
      form.additionalQualifications = bg.additional_qualifications || ''
    }
  } catch {
    // Keep empty form if offline
  }
})

watch(previewValidation, (enabled) => {
  if (enabled) {
    fieldErrors.value = validateAcademicBackgroundForm(form)
    stepCompleted.value = false
  } else {
    fieldErrors.value = {}
  }
})

const errorCount = computed(() => Object.keys(fieldErrors.value).length)

function handleUpdateField(field: keyof AcademicBackgroundFormPayload, value: string) {
  ;(form[field] as string) = value
  stepCompleted.value = false

  // When switching Examination Status away from 'Passed', clear conditional errors
  if (field === 'examinationStatus' && value !== 'Passed') {
    const next = { ...fieldErrors.value }
    delete next.candidateNumber
    delete next.totalExaminationScore
    delete next.gradeResult
    fieldErrors.value = next
  }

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
    await updateAcademicBackgroundApi(appId, buildAcademicPayload(true))
  } catch {
    // Keep local timestamp if offline
  }
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  stepCompleted.value = false
}

function handlePrevious() {
  navigateTo('/personal-information')
}

async function handleContinue() {
  const errors = validateAcademicBackgroundForm(form)
  fieldErrors.value = errors

  if (Object.keys(errors).length === 0) {
    try {
      const appId = currentApplicationId.value ?? (await getOrCreateCurrentApplicationApi()).id
      currentApplicationId.value = appId
      await updateAcademicBackgroundApi(appId, buildAcademicPayload(false))
    } catch {
      // Proceed gracefully if offline
    }
    stepCompleted.value = true
    const now = new Date()
    draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    navigateTo('/faculty-major')
  } else {
    stepCompleted.value = false
  }
}

function handleSidebarSelect(id: DashboardNavId) {
  if (id === 'dashboard') {
    navigateTo('/dashboard')
    return
  }
  if (id === 'personal-info') {
    navigateTo('/personal-information')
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
        <!-- 2. Application Progress (Step 2 of 5 — Academic Background Active) -->
        <ApplicationStepBanner
          :steps="academicBackgroundStepIndicator"
          :current-step-number="2"
          step-title="Application Progress — Academic Background"
          :preview-validation="previewValidation"
          @select-step="handleSidebarSelect"
          @toggle-validation-preview="previewValidation = !previewValidation"
        />

        <!-- Academic Background Form Sections -->
        <form class="space-y-6" novalidate @submit.prevent="handleContinue">
          <!-- 3. High School Information Card -->
          <HighSchoolInformationCard
            :form="form"
            :errors="fieldErrors"
            @update-field="handleUpdateField"
          />

          <!-- 4. High School Examination Card -->
          <HighSchoolExaminationCard
            :form="form"
            :errors="fieldErrors"
            @update-field="handleUpdateField"
          />

          <!-- 5. Previous Education Card -->
          <PreviousEducationCard
            :form="form"
            :errors="fieldErrors"
            @update-field="handleUpdateField"
          />

          <!-- 6. Form Actions (Save Draft, Previous, Continue to Faculty & Major) -->
          <AcademicBackgroundFormActions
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
