<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import FacultyMajorFormActions from '../components/faculty-major/FacultyMajorFormActions.vue'
import PortalFacultyCardGrid from '../components/faculty-major/PortalFacultyCardGrid.vue'
import PortalProgramSelectionList from '../components/faculty-major/PortalProgramSelectionList.vue'
import ProgramFilterBar from '../components/faculty-major/ProgramFilterBar.vue'
import SelectedProgramSummaryCard from '../components/faculty-major/SelectedProgramSummaryCard.vue'
import ApplicationStepBanner from '../components/personal-info/ApplicationStepBanner.vue'
import {
  facultyMajorStepIndicator,
  portalFacultyCards,
  portalMajorPrograms,
} from '../data/facultyMajorPageData'
import { navigateTo } from '../router'
import {
  getOrCreateCurrentApplicationApi,
  updateProgramSelectionApi,
} from '../services/applicationService'
import {
  fetchFacultiesApi,
  fetchMajorsApi,
  type ApiFaculty,
  type ApiMajor,
} from '../services/programService'
import type {
  DashboardNavId,
  PortalDegreeLevel,
  PortalMajorProgramItem,
  PortalStudyMode,
} from '../types/admissions'
import { filterPortalMajorPrograms } from '../utils/helpers'

const activeSidebarId = ref<DashboardNavId>('faculty-major')

// Filter states
const searchQuery = ref('')
const selectedFacultyId = ref('')
const selectedDegreeLevel = ref<PortalDegreeLevel | ''>('')
const selectedStudyMode = ref<PortalStudyMode | ''>('')

// Selected Academic Program state (starts empty to show clear empty state before selection)
const selectedProgram = ref<PortalMajorProgramItem | null>(null)
const validationError = ref('')
const previewValidation = ref(false)
const draftSavedAt = ref<string | null>(null)
const stepCompleted = ref(false)
const currentApplicationId = ref<number | null>(null)
const apiFaculties = ref<ApiFaculty[]>([])
const apiMajors = ref<ApiMajor[]>([])

onMounted(async () => {
  try {
    const [app, facRes, majRes] = await Promise.all([
      getOrCreateCurrentApplicationApi(),
      fetchFacultiesApi(),
      fetchMajorsApi(),
    ])
    currentApplicationId.value = app.id
    apiFaculties.value = facRes.data
    apiMajors.value = majRes.data

    if (app.major?.slug || app.major?.name) {
      const matched = portalMajorPrograms.find(
        (p) =>
          p.id === app.major?.slug ||
          p.name.toLowerCase() === (app.major?.name || '').toLowerCase(),
      )
      if (matched) {
        selectedProgram.value = matched
      }
    }
  } catch {
    // Keep default catalog when offline
  }
})

async function persistProgramSelection() {
  if (!selectedProgram.value) return
  const matchedMajor = apiMajors.value.find(
    (m) =>
      m.slug === selectedProgram.value?.id ||
      m.name.toLowerCase() === selectedProgram.value?.name.toLowerCase(),
  )
  const matchedFaculty = matchedMajor
    ? apiFaculties.value.find((f) => f.id === matchedMajor.faculty_id)
    : apiFaculties.value.find(
        (f) =>
          f.slug === selectedProgram.value?.facultyId ||
          f.name.toLowerCase() === selectedProgram.value?.facultyName.toLowerCase(),
      )

  if (!matchedFaculty || !matchedMajor) return

  const appId = currentApplicationId.value ?? (await getOrCreateCurrentApplicationApi()).id
  currentApplicationId.value = appId
  await updateProgramSelectionApi(appId, {
    faculty_id: matchedFaculty.id,
    major_id: matchedMajor.id,
    degree_level: selectedProgram.value.degreeLevel,
    study_mode: selectedProgram.value.studyMode,
  })
}

watch(previewValidation, (enabled) => {
  if (enabled && !selectedProgram.value) {
    validationError.value =
      'Please select an academic faculty and major program before continuing to Step 4 (Document Upload).'
    stepCompleted.value = false
  } else {
    validationError.value = ''
  }
})

const filteredPrograms = computed(() =>
  filterPortalMajorPrograms(portalMajorPrograms, {
    searchQuery: searchQuery.value,
    facultyId: selectedFacultyId.value,
    degreeLevel: selectedDegreeLevel.value,
    studyMode: selectedStudyMode.value,
  }),
)

function handleSelectFacultyCard(facultyId: string) {
  selectedFacultyId.value = facultyId
  if (facultyId) {
    const el = document.getElementById('portal-program-selection-section')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

function handleSelectProgram(program: PortalMajorProgramItem) {
  if (program.available === false) return
  selectedProgram.value = program
  validationError.value = ''
  stepCompleted.value = false
}

function handleClearSelection() {
  selectedProgram.value = null
  stepCompleted.value = false
}

function handleResetFilters() {
  searchQuery.value = ''
  selectedFacultyId.value = ''
  selectedDegreeLevel.value = ''
  selectedStudyMode.value = ''
}

async function handleSaveDraft() {
  try {
    await persistProgramSelection()
  } catch {
    // Fallback gracefully
  }
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  stepCompleted.value = false
}

function handlePrevious() {
  navigateTo('/academic-background')
}

async function handleContinue() {
  if (!selectedProgram.value) {
    validationError.value =
      'Please select an academic faculty and major program before continuing to Step 4 (Document Upload).'
    stepCompleted.value = false
    return
  }

  try {
    await persistProgramSelection()
  } catch {
    // Proceed gracefully if offline
  }

  validationError.value = ''
  stepCompleted.value = true
  const now = new Date()
  draftSavedAt.value = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  navigateTo('/documents')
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
  if (id === 'academic-background') {
    navigateTo('/academic-background')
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
        <!-- 2. Application Progress (Step 3 of 5 — Faculty & Major Active) -->
        <ApplicationStepBanner
          :steps="facultyMajorStepIndicator"
          :current-step-number="3"
          step-title="Application Progress — Faculty & Major Selection"
          :preview-validation="previewValidation"
          @select-step="handleSidebarSelect"
          @toggle-validation-preview="previewValidation = !previewValidation"
        />

        <!-- 3 & 4. Page Heading + Program Search and Filters -->
        <ProgramFilterBar
          v-model:search-query="searchQuery"
          v-model:selected-faculty-id="selectedFacultyId"
          v-model:selected-degree-level="selectedDegreeLevel"
          v-model:selected-study-mode="selectedStudyMode"
          :total-matching-programs="filteredPrograms.length"
          @reset-filters="handleResetFilters"
        />

        <!-- 5. Faculty Cards -->
        <PortalFacultyCardGrid
          :faculties="portalFacultyCards"
          :active-faculty-id="selectedFacultyId"
          @select-faculty="handleSelectFacultyCard"
        />

        <!-- 6. Academic Program Selection -->
        <PortalProgramSelectionList
          :programs="filteredPrograms"
          :selected-program-id="selectedProgram?.id || ''"
          @select-program="handleSelectProgram"
        />

        <!-- 7. Selected Program Summary -->
        <SelectedProgramSummaryCard
          :selected-program="selectedProgram"
          :has-validation-error="Boolean(validationError)"
          @clear-selection="handleClearSelection"
        />

        <!-- 8. Form Actions -->
        <FacultyMajorFormActions
          :draft-saved-at="draftSavedAt"
          :step-completed="stepCompleted"
          :validation-error="validationError"
          @previous="handlePrevious"
          @save-draft="handleSaveDraft"
          @continue="handleContinue"
        />
          </main>
  </div>
</template>
