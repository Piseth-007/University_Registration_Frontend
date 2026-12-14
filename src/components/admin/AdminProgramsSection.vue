<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import ConfirmDeleteModal from './ConfirmDeleteModal.vue'
import UndoToast from './UndoToast.vue'
import ModalTransition from '../common/ModalTransition.vue'
import NumberPopIn from '../common/NumberPopIn.vue'
import PageSideBySide from '../common/PageSideBySide.vue'
import SlidingTabs from '../common/SlidingTabs.vue'
import { ApiError } from '../../services/api'
import {
  createFacultyApi,
  createMajorApi,
  deleteFacultyApi,
  deleteMajorApi,
  getMajorStudyModes,
  STUDY_MODE_OPTIONS,
  updateFacultyApi,
  updateMajorApi,
  type ApiFaculty,
  type ApiMajor,
} from '../../services/programService'

const props = defineProps<{
  faculties: ApiFaculty[]
  majors: ApiMajor[]
  isLoading: boolean
  initialError?: string
}>()

const emit = defineEmits<{
  (e: 'refresh'): void
}>()

const errorMsg = ref(props.initialError || '')
const successMsg = ref('')
const isSubmitting = ref(false)

watch(
  () => props.initialError,
  (val) => {
    if (val) errorMsg.value = val
  },
)

function showSuccess(message: string) {
  successMsg.value = message
  setTimeout(() => {
    if (successMsg.value === message) successMsg.value = ''
  }, 4500)
}

// --- Master-Detail Selection & Filters ---
const selectedFacultyId = ref<number | 'ALL'>('ALL')
const facultyPanelDirection = ref<'forward' | 'backward'>('forward')

watch(selectedFacultyId, (next, prev) => {
  if (next === 'ALL') {
    facultyPanelDirection.value = 'backward'
    return
  }
  if (prev === 'ALL') {
    facultyPanelDirection.value = 'forward'
    return
  }
  const prevIdx = props.faculties.findIndex((f) => f.id === prev)
  const nextIdx = props.faculties.findIndex((f) => f.id === next)
  facultyPanelDirection.value = nextIdx < prevIdx ? 'backward' : 'forward'
})
const facultySearch = ref('')
const majorSearch = ref('')
const majorStatusFilter = ref<'ALL' | 'active' | 'inactive'>('ALL')
const majorDegreeFilter = ref<string>('ALL')

// --- Confirm Delete Modal & Undoable Delete Toast ---
const UNDO_SECONDS = 6
const deleteTarget = ref<
  | { kind: 'faculty'; item: ApiFaculty }
  | { kind: 'major'; item: ApiMajor }
  | null
>(null)

const pendingDelete = ref<{
  kind: 'faculty' | 'major'
  id: number
  label: string
  secondsLeft: number
  intervalId: ReturnType<typeof setInterval> | null
} | null>(null)

const visibleFaculties = computed(() => {
  const hiddenId =
    pendingDelete.value?.kind === 'faculty' ? pendingDelete.value.id : null
  const q = facultySearch.value.trim().toLowerCase()
  return props.faculties.filter((f) => {
    if (hiddenId !== null && f.id === hiddenId) return false
    if (!q) return true
    return (
      f.name.toLowerCase().includes(q) ||
      (f.short_name || '').toLowerCase().includes(q) ||
      (f.description || '').toLowerCase().includes(q)
    )
  })
})

const allVisibleFacultiesCount = computed(() => {
  const hiddenId =
    pendingDelete.value?.kind === 'faculty' ? pendingDelete.value.id : null
  return props.faculties.filter((f) => f.id !== hiddenId)
})

const allVisibleMajors = computed(() => {
  const hiddenMajorId =
    pendingDelete.value?.kind === 'major' ? pendingDelete.value.id : null
  return props.majors.filter((m) => m.id !== hiddenMajorId)
})

const majorsCountByFaculty = computed(() => {
  const counts = new Map<number, number>()
  for (const maj of allVisibleMajors.value) {
    counts.set(maj.faculty_id, (counts.get(maj.faculty_id) ?? 0) + 1)
  }
  return counts
})

const selectedFaculty = computed<ApiFaculty | null>(() => {
  if (selectedFacultyId.value === 'ALL') return null
  return props.faculties.find((f) => f.id === selectedFacultyId.value) ?? null
})

const degreeOptions = computed(() => {
  const set = new Set<string>()
  for (const maj of allVisibleMajors.value) {
    if (maj.degree_level) set.add(maj.degree_level)
  }
  return Array.from(set)
})

const filteredMajors = computed(() => {
  const q = majorSearch.value.trim().toLowerCase()
  return allVisibleMajors.value.filter((maj) => {
    if (
      selectedFacultyId.value !== 'ALL' &&
      maj.faculty_id !== selectedFacultyId.value
    ) {
      return false
    }
    if (majorStatusFilter.value === 'active' && !maj.is_active) return false
    if (majorStatusFilter.value === 'inactive' && maj.is_active) return false
    if (
      majorDegreeFilter.value !== 'ALL' &&
      maj.degree_level !== majorDegreeFilter.value
    ) {
      return false
    }
    if (!q) return true
    return (
      maj.name.toLowerCase().includes(q) ||
      (maj.faculty?.name || '').toLowerCase().includes(q) ||
      maj.degree_level.toLowerCase().includes(q) ||
      getMajorStudyModes(maj).some((mode) => mode.toLowerCase().includes(q))
    )
  })
})

// --- KPI Summary Stats ---
const catalogStats = computed(() => {
  const facs = allVisibleFacultiesCount.value
  const majs = allVisibleMajors.value
  const activeFacs = facs.filter((f) => f.is_active).length
  const activeMajs = majs.filter((m) => m.is_active).length
  const bachelorCount = majs.filter((m) =>
    m.degree_level.toLowerCase().includes('bachelor'),
  ).length
  const multiModeCount = majs.filter(
    (m) => getMajorStudyModes(m).length > 1,
  ).length

  return {
    totalFaculties: facs.length,
    activeFaculties: activeFacs,
    inactiveFaculties: facs.length - activeFacs,
    totalMajors: majs.length,
    activeMajors: activeMajs,
    inactiveMajors: majs.length - activeMajs,
    bachelorCount,
    otherDegreesCount: majs.length - bachelorCount,
    multiModeCount,
  }
})

function clearPendingTimer() {
  if (pendingDelete.value?.intervalId) {
    clearInterval(pendingDelete.value.intervalId)
    pendingDelete.value.intervalId = null
  }
}

async function commitPendingDelete() {
  const current = pendingDelete.value
  if (!current) return
  clearPendingTimer()
  pendingDelete.value = null

  try {
    if (current.kind === 'faculty') {
      await deleteFacultyApi(current.id)
      if (selectedFacultyId.value === current.id) {
        selectedFacultyId.value = 'ALL'
      }
    } else {
      await deleteMajorApi(current.id)
    }
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError
        ? error.message
        : `Failed to delete ${current.kind}.`
  }
}

function requestDeleteFaculty(fac: ApiFaculty) {
  deleteTarget.value = { kind: 'faculty', item: fac }
}

function requestDeleteMajor(maj: ApiMajor) {
  deleteTarget.value = { kind: 'major', item: maj }
}

function cancelDeleteModal() {
  deleteTarget.value = null
}

async function confirmDeleteItem() {
  const target = deleteTarget.value
  if (!target) return
  deleteTarget.value = null

  if (pendingDelete.value) {
    await commitPendingDelete()
  }

  errorMsg.value = ''
  successMsg.value = ''

  if (target.kind === 'faculty' && selectedFacultyId.value === target.item.id) {
    selectedFacultyId.value = 'ALL'
  }

  const entry = {
    kind: target.kind,
    id: target.item.id,
    label: target.item.name,
    secondsLeft: UNDO_SECONDS,
    intervalId: null as ReturnType<typeof setInterval> | null,
  }
  pendingDelete.value = entry

  entry.intervalId = setInterval(() => {
    if (!pendingDelete.value) return
    pendingDelete.value.secondsLeft -= 1
    if (pendingDelete.value.secondsLeft <= 0) {
      void commitPendingDelete()
    }
  }, 1000)
}

function undoPendingDelete() {
  const current = pendingDelete.value
  if (!current) return
  clearPendingTimer()
  pendingDelete.value = null
  showSuccess(`Restored ${current.kind} "${current.label}".`)
}

onBeforeUnmount(() => {
  if (pendingDelete.value) {
    void commitPendingDelete()
  }
})

// --- Faculty Modal (Create / Edit) ---
const facultyModalOpen = ref(false)
const editingFacultyId = ref<number | null>(null)
const facultyForm = reactive({
  name: '',
  short_name: '',
  description: '',
  is_active: true,
})

function openCreateFacultyModal() {
  editingFacultyId.value = null
  facultyForm.name = ''
  facultyForm.short_name = ''
  facultyForm.description = ''
  facultyForm.is_active = true
  errorMsg.value = ''
  facultyModalOpen.value = true
}

function openEditFacultyModal(fac: ApiFaculty) {
  editingFacultyId.value = fac.id
  facultyForm.name = fac.name
  facultyForm.short_name = fac.short_name
  facultyForm.description = fac.description || ''
  facultyForm.is_active = Boolean(fac.is_active)
  errorMsg.value = ''
  facultyModalOpen.value = true
}

function closeFacultyModal() {
  facultyModalOpen.value = false
  editingFacultyId.value = null
}

async function handleSubmitFaculty() {
  if (!facultyForm.name.trim() || !facultyForm.short_name.trim()) {
    errorMsg.value = 'Faculty name and short name are required.'
    return
  }
  errorMsg.value = ''
  isSubmitting.value = true
  try {
    if (editingFacultyId.value !== null) {
      await updateFacultyApi(editingFacultyId.value, {
        name: facultyForm.name.trim(),
        short_name: facultyForm.short_name.trim(),
        description: facultyForm.description.trim() || null,
        is_active: facultyForm.is_active,
      })
      showSuccess('Faculty updated successfully.')
    } else {
      await createFacultyApi({
        name: facultyForm.name.trim(),
        short_name: facultyForm.short_name.trim(),
        description: facultyForm.description.trim() || undefined,
        is_active: facultyForm.is_active,
      })
      showSuccess('Faculty created successfully.')
    }
    closeFacultyModal()
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Failed to save faculty.'
  } finally {
    isSubmitting.value = false
  }
}

async function handleToggleFacultyActive(fac: ApiFaculty) {
  errorMsg.value = ''
  try {
    await updateFacultyApi(fac.id, { is_active: !fac.is_active })
    showSuccess(
      `${fac.name} marked as ${!fac.is_active ? 'active' : 'inactive'}.`,
    )
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError
        ? error.message
        : 'Failed to update faculty status.'
  }
}

// --- Major Modal (Create / Edit) ---
const majorModalOpen = ref(false)
const editingMajorId = ref<number | null>(null)
const majorForm = reactive({
  faculty_id: 0,
  name: '',
  degree_level: "Bachelor's Degree",
  study_modes: ['Morning'] as string[],
  is_active: true,
})

const selectableStudyModes = computed(() => {
  const options: string[] = [...STUDY_MODE_OPTIONS]
  for (const mode of majorForm.study_modes) {
    if (mode && !options.includes(mode)) {
      options.push(mode)
    }
  }
  return options
})

function toggleMajorStudyMode(mode: string) {
  const idx = majorForm.study_modes.indexOf(mode)
  if (idx >= 0) {
    majorForm.study_modes.splice(idx, 1)
  } else {
    majorForm.study_modes.push(mode)
  }
}

function selectAllMajorStudyModes() {
  majorForm.study_modes = [...selectableStudyModes.value]
}

function openCreateMajorModal(presetFacultyId?: number) {
  editingMajorId.value = null
  majorForm.faculty_id =
    presetFacultyId ??
    (selectedFacultyId.value !== 'ALL'
      ? selectedFacultyId.value
      : props.faculties[0]?.id ?? 0)
  majorForm.name = ''
  majorForm.degree_level = "Bachelor's Degree"
  majorForm.study_modes = ['Morning']
  majorForm.is_active = true
  errorMsg.value = ''
  majorModalOpen.value = true
}

function openEditMajorModal(maj: ApiMajor) {
  editingMajorId.value = maj.id
  majorForm.faculty_id = maj.faculty_id
  majorForm.name = maj.name
  majorForm.degree_level = maj.degree_level
  const assignedModes = getMajorStudyModes(maj)
  majorForm.study_modes =
    assignedModes.length > 0 ? [...assignedModes] : ['Morning']
  majorForm.is_active = Boolean(maj.is_active)
  errorMsg.value = ''
  majorModalOpen.value = true
}

function closeMajorModal() {
  majorModalOpen.value = false
  editingMajorId.value = null
}

async function handleSubmitMajor() {
  if (!majorForm.faculty_id || !majorForm.name.trim()) {
    errorMsg.value = 'Please select a faculty and enter a major name.'
    return
  }
  if (majorForm.study_modes.length === 0) {
    errorMsg.value = 'Please select at least one study mode for this major.'
    return
  }
  errorMsg.value = ''
  isSubmitting.value = true
  try {
    const selectedModes = [...majorForm.study_modes]
    if (editingMajorId.value !== null) {
      await updateMajorApi(editingMajorId.value, {
        faculty_id: majorForm.faculty_id,
        name: majorForm.name.trim(),
        degree_level: majorForm.degree_level,
        study_modes: selectedModes,
        is_active: majorForm.is_active,
      })
      showSuccess('Major updated successfully.')
    } else {
      await createMajorApi({
        faculty_id: majorForm.faculty_id,
        name: majorForm.name.trim(),
        degree_level: majorForm.degree_level,
        study_modes: selectedModes,
        is_active: majorForm.is_active,
      })
      showSuccess('Major created successfully.')
    }
    closeMajorModal()
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Failed to save major.'
  } finally {
    isSubmitting.value = false
  }
}

async function handleToggleMajorActive(maj: ApiMajor) {
  errorMsg.value = ''
  try {
    await updateMajorApi(maj.id, { is_active: !maj.is_active })
    showSuccess(
      `${maj.name} marked as ${!maj.is_active ? 'active' : 'inactive'}.`,
    )
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError
        ? error.message
        : 'Failed to update major status.'
  }
}

function studyModeChipClass(mode: string): string {
  const lower = mode.toLowerCase()
  if (lower.includes('morning')) {
    return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
  }
  if (lower.includes('evening')) {
    return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
  }
  if (lower.includes('night')) {
    return 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]'
  }
  return 'bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]'
}
</script>

<template>
  <section class="space-y-6">
    <!-- Page Header -->
    <div
      class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
    >
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          Academic Catalog Administration
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          Faculties &amp; Majors
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="h-10 px-3.5 rounded-xl border border-[#E2E4E9] bg-white text-[13px] font-semibold text-[#374151] hover:border-[#781D2B] hover:text-[#781D2B] transition-colors cursor-pointer"
          @click="emit('refresh')"
        >
          {{ isLoading ? 'Refreshing…' : 'Refresh' }}
        </button>
        <button
          type="button"
          class="h-10 px-4 rounded-xl border border-[#781D2B] bg-[#FDF7F8] text-[#781D2B] hover:bg-[#FCECEE] text-[13px] font-semibold transition-colors cursor-pointer"
          @click="openCreateFacultyModal"
        >
          + New Faculty
        </button>
        <button
          type="button"
          :disabled="faculties.length === 0"
          class="h-10 px-4 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-50 text-white text-[13px] font-semibold transition-colors cursor-pointer shadow-xs"
          @click="openCreateMajorModal()"
        >
          + New Major
        </button>
      </div>
    </div>

    <!-- Feedback Banners -->
    <div
      v-if="errorMsg"
      class="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px] flex items-center justify-between gap-3"
    >
      <span>{{ errorMsg }}</span>
      <button
        type="button"
        class="text-[12px] font-semibold hover:underline cursor-pointer"
        @click="errorMsg = ''"
      >
        Dismiss
      </button>
    </div>
    <div
      v-if="successMsg"
      class="p-4 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[13px] font-semibold flex items-center justify-between gap-3"
    >
      <span>{{ successMsg }}</span>
      <button
        type="button"
        class="text-[12px] font-semibold hover:underline cursor-pointer"
        @click="successMsg = ''"
      >
        Dismiss
      </button>
    </div>

    <!-- KPI Summary Strip -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
        <p class="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          Faculties
        </p>
        <p class="text-[28px] font-bold text-[#781D2B] mt-1.5">
          <NumberPopIn :value="catalogStats.totalFaculties" />
        </p>
        <p class="text-[12px] text-[#6B7280] mt-1">
          <NumberPopIn :value="catalogStats.activeFaculties" /> Active • <NumberPopIn :value="catalogStats.inactiveFaculties" /> Inactive
        </p>
      </div>

      <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
        <p class="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          Total Majors
        </p>
        <p class="text-[28px] font-bold text-[#252525] mt-1.5">
          <NumberPopIn :value="catalogStats.totalMajors" />
        </p>
        <p class="text-[12px] text-[#6B7280] mt-1">
          <NumberPopIn :value="catalogStats.activeMajors" /> Active • <NumberPopIn :value="catalogStats.inactiveMajors" /> Inactive
        </p>
      </div>

      <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
        <p class="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          Degree Levels
        </p>
        <p class="text-[28px] font-bold text-[#1D4ED8] mt-1.5">
          <NumberPopIn :value="catalogStats.bachelorCount" />
        </p>
        <p class="text-[12px] text-[#6B7280] mt-1">
          Bachelor's • <NumberPopIn :value="catalogStats.otherDegreesCount" /> Master's / Diploma
        </p>
      </div>

      <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
        <p class="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          Multi-Shift Majors
        </p>
        <p class="text-[28px] font-bold text-[#166534] mt-1.5">
          <NumberPopIn :value="catalogStats.multiModeCount" />
        </p>
        <p class="text-[12px] text-[#6B7280] mt-1">
          Offering 2+ study shifts
        </p>
      </div>
    </div>

    <!-- Master-Detail Catalog Layout -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- LEFT 4 COLS: Faculties Directory Rail -->
      <aside
        class="xl:col-span-4 bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden flex flex-col"
      >
        <div class="p-4 border-b border-[#EBECEF] space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-[15px] font-bold text-[#252525]">
              Faculties (<NumberPopIn :value="allVisibleFacultiesCount.length" />)
            </h2>
          
          </div>
          <input
            v-model="facultySearch"
            type="search"
            placeholder="Search faculties..."
            class="w-full h-9 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
          />
        </div>

        <div class="p-2.5 space-y-1.5 max-h-[640px] overflow-y-auto">
          <!-- All Faculties Overview Item -->
          <button
            type="button"
            class="w-full px-3.5 py-3 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            :class="
              selectedFacultyId === 'ALL'
                ? 'bg-[#781D2B] text-white shadow-xs'
                : 'bg-[#FAFAFB] hover:bg-[#F3F4F6] text-[#252525]'
            "
            @click="selectedFacultyId = 'ALL'"
          >
            <div>
              <p class="text-[13.5px] font-bold">All Faculties</p>
              <p
                class="text-[11.5px] mt-0.5"
                :class="selectedFacultyId === 'ALL' ? 'text-white/80' : 'text-[#6B7280]'"
              >
                View complete university catalog
              </p>
            </div>
            <span
              class="px-2.5 py-0.5 rounded-full text-[11.5px] font-bold shrink-0"
              :class="
                selectedFacultyId === 'ALL'
                  ? 'bg-white/20 text-white'
                  : 'bg-white border border-[#E2E4E9] text-[#781D2B]'
              "
            >
              {{ allVisibleMajors.length }}
            </span>
          </button>

          <div
            v-if="isLoading && visibleFaculties.length === 0"
            class="py-8 text-center text-[13px] text-[#6B7280]"
          >
            Loading faculties…
          </div>
          <div
            v-else-if="visibleFaculties.length === 0"
            class="py-8 text-center text-[13px] text-[#6B7280]"
          >
            No matching faculties.
          </div>

          <!-- Faculty Cards -->
          <div
            v-for="fac in visibleFaculties"
            :key="fac.id"
            role="button"
            tabindex="0"
            class="p-3.5 rounded-xl border transition-all cursor-pointer group"
            :class="
              selectedFacultyId === fac.id
                ? 'bg-[#FDF7F8] border-[#781D2B] shadow-2xs'
                : 'bg-white border-[#EBECEF] hover:border-[#D1D5DB] hover:bg-[#FAFAFB]'
            "
            @click="selectedFacultyId = fac.id"
            @keydown.enter.prevent="selectedFacultyId = fac.id"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span
                    class="w-2 h-2 rounded-full shrink-0"
                    :class="fac.is_active ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'"
                    :title="fac.is_active ? 'Active' : 'Inactive'"
                  ></span>
                  <p class="text-[13.5px] font-bold text-[#252525] truncate">
                    {{ fac.name }}
                  </p>
                </div>
                <p class="text-[11.5px] text-[#6B7280] mt-0.5 pl-4">
                  {{ fac.short_name }} •
                  {{ majorsCountByFaculty.get(fac.id) ?? fac.majors_count ?? 0 }}
                  {{ (majorsCountByFaculty.get(fac.id) ?? fac.majors_count ?? 0) === 1 ? 'major' : 'majors' }}
                </p>
              </div>
              <span
                class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0"
                :class="
                  fac.is_active
                    ? 'bg-[#ECFDF5] text-[#166534]'
                    : 'bg-[#F3F4F6] text-[#6B7280]'
                "
              >
                {{ fac.is_active ? 'Active' : 'Inactive' }}
              </span>
            </div>

            <p
              v-if="fac.description"
              class="text-[12px] text-[#6B7280] mt-2 pl-4 line-clamp-2"
            >
              {{ fac.description }}
            </p>

            <!-- Compact Faculty Actions -->
            <div
              class="mt-3 pt-2.5 border-t border-[#F0F1F4] flex items-center justify-end gap-1.5"
              @click.stop
            >
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold text-[#374151] bg-white border border-[#E2E4E9] hover:border-[#781D2B] hover:text-[#781D2B] transition-colors cursor-pointer"
                @click="openEditFacultyModal(fac)"
              >
                Edit
              </button>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold text-[#781D2B] bg-[#FDF7F8] border border-[#EBCFD4] hover:bg-[#FCECEE] transition-colors cursor-pointer"
                @click="handleToggleFacultyActive(fac)"
              >
                {{ fac.is_active ? 'Deactivate' : 'Activate' }}
              </button>
              <button
                type="button"
                class="px-2.5 py-1 rounded-lg text-[11.5px] font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                @click="requestDeleteFaculty(fac)"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </aside>

      <!-- RIGHT 8 COLS: Majors Workspace -->
      <div class="xl:col-span-8 bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden">
        <PageSideBySide :direction="facultyPanelDirection">
          <div :key="String(selectedFacultyId)">
        <!-- Selected Faculty Banner & Toolbar -->
        <div class="p-5 border-b border-[#EBECEF] space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-[17px] font-bold text-[#252525]">
                  {{ selectedFaculty ? selectedFaculty.name : 'All Academic Majors' }}
                </h2>
                <span class="px-2.5 py-0.5 rounded-full text-[11.5px] font-bold bg-[#FDF2F4] text-[#781D2B]">
                  {{ filteredMajors.length }} {{ filteredMajors.length === 1 ? 'major' : 'majors' }}
                </span>
              </div>
              
            </div>
          </div>

          <!-- Search + Status Pills + Degree Filter -->
          <div class="flex flex-col md:flex-row md:items-center gap-3">
            <input
              v-model="majorSearch"
              type="search"
              placeholder="Search major name, degree, or study mode..."
              class="flex-1 h-9 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            />

            <div class="flex flex-wrap items-center gap-2">
              <SlidingTabs
                :model-value="majorStatusFilter"
                indicator-class="bg-white rounded-lg shadow-2xs"
                class="inline-flex rounded-xl bg-[#F5F6F8] p-1 border border-[#E2E4E9]"
              >
                <button
                  v-for="st in (['ALL', 'active', 'inactive'] as const)"
                  :key="st"
                  type="button"
                  :data-tab-active="majorStatusFilter === st ? 'true' : undefined"
                  class="t-tab px-3 py-1 rounded-lg text-[12px] font-semibold capitalize transition-colors cursor-pointer"
                  :class="
                    majorStatusFilter === st
                      ? 'text-[#781D2B]'
                      : 'text-[#6B7280] hover:text-[#252525]'
                  "
                  @click="majorStatusFilter = st"
                >
                  {{ st === 'ALL' ? 'All' : st }}
                </button>
              </SlidingTabs>

              <select
                v-model="majorDegreeFilter"
                aria-label="Filter by degree level"
                class="h-9 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px] font-medium text-[#252525] focus:bg-white focus:border-[#781D2B] focus:outline-none"
              >
                <option value="ALL">All Degrees</option>
                <option v-for="deg in degreeOptions" :key="deg" :value="deg">
                  {{ deg }}
                </option>
              </select>
            </div>
          </div>
        </div>

        <!-- Majors Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr
                class="bg-[#FAFAFB] border-b border-[#EBECEF] text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]"
              >
                <th class="px-5 py-3.5">Major &amp; Faculty</th>
                <th class="px-5 py-3.5">Degree</th>
                <th class="px-5 py-3.5">Study Shifts</th>
                <th class="px-5 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#EBECEF] text-[13px]">
              <tr v-if="isLoading && majors.length === 0">
                <td colspan="5" class="px-5 py-12 text-center text-[#6B7280]">
                  Loading academic majors…
                </td>
              </tr>
              <tr v-else-if="filteredMajors.length === 0">
                <td colspan="5" class="px-5 py-12 text-center">
                  <p class="text-[14px] font-semibold text-[#252525]">
                    No majors match your filters
                  </p>
                  <p class="text-[12.5px] text-[#6B7280] mt-1">
                    Try clearing your search or add a new major to this faculty.
                  </p>
                  <button
                    v-if="faculties.length > 0"
                    type="button"
                    class="mt-3 px-4 py-2 rounded-xl bg-[#781D2B] text-white text-[12.5px] font-semibold hover:bg-[#5E1520] cursor-pointer"
                    @click="openCreateMajorModal(selectedFaculty?.id)"
                  >
                    + Add Major
                  </button>
                </td>
              </tr>
              <tr
                v-for="maj in filteredMajors"
                :key="maj.id"
                class="hover:bg-[#FAFAFB] transition-colors"
              >
                <td class="px-5 py-3.5">
                  <p class="font-bold text-[#252525]">{{ maj.name }}</p>
                  <p class="text-[12px] text-[#6B7280] mt-0.5">
                    {{ maj.faculty?.name || 'Unassigned Faculty' }}
                  </p>
                </td>
                <td class="px-5 py-3.5">
                  <span
                    class="inline-flex px-2.5 py-1 rounded-lg bg-[#F5F6F8] border border-[#E5E7EB] text-[11.5px] font-semibold text-[#374151] whitespace-nowrap"
                  >
                    {{ maj.degree_level }}
                  </span>
                </td>
                <td class="px-5 py-3.5">
                  <div class="flex flex-wrap gap-1.5">
                    <span
                      v-for="mode in getMajorStudyModes(maj)"
                      :key="mode"
                      class="px-2 py-0.5 rounded-md border text-[11px] font-semibold"
                      :class="studyModeChipClass(mode)"
                    >
                      {{ mode }}
                    </span>
                  </div>
                </td>
                <td class="px-5 py-3.5">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer"
                    :class="
                      maj.is_active
                        ? 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0] hover:bg-[#D1FAE5]'
                        : 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB] hover:bg-[#E5E7EB]'
                    "
                    :title="maj.is_active ? 'Click to deactivate' : 'Click to activate'"
                    @click="handleToggleMajorActive(maj)"
                  >
                    <span
                      class="w-1.5 h-1.5 rounded-full"
                      :class="maj.is_active ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'"
                    ></span>
                    <span>{{ maj.is_active ? 'Active' : 'Inactive' }}</span>
                  </button>
                </td>
                <td class="px-5 py-3.5 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      class="px-2.5 py-1.5 rounded-lg border border-[#E2E4E9] bg-white text-[12px] font-semibold text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B] transition-colors cursor-pointer"
                      @click="openEditMajorModal(maj)"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      class="px-2.5 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[12px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                      @click="requestDeleteMajor(maj)"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
          </div>
        </PageSideBySide>
      </div>
    </div>

    <!-- Create / Edit Faculty Modal -->
    <ModalTransition>
      <div
        v-if="facultyModalOpen"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        @click.self="closeFacultyModal"
      >
        <form
          class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-2xl w-full max-w-lg overflow-hidden"
          @submit.prevent="handleSubmitFaculty"
        >
        <div class="px-6 py-4 border-b border-[#EBECEF] flex items-center justify-between">
          <div>
            <h3 class="text-[17px] font-bold text-[#252525]">
              {{ editingFacultyId !== null ? 'Edit Faculty' : 'Create New Faculty' }}
            </h3>
            <p class="text-[12px] text-[#6B7280] mt-0.5">
              Define faculty identity and catalog visibility.
            </p>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F5F6F8] hover:text-[#252525] cursor-pointer"
            @click="closeFacultyModal"
          >
            ✕
          </button>
        </div>

        <div class="p-6 space-y-4 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Faculty Name *
            </label>
            <input
              v-model="facultyForm.name"
              type="text"
              required
              placeholder="e.g. Faculty of Science"
              class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            />
          </div>

          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Short Name *
            </label>
            <input
              v-model="facultyForm.short_name"
              type="text"
              required
              placeholder="e.g. Science"
              class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            />
          </div>

          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Description (Optional)
            </label>
            <textarea
              v-model="facultyForm.description"
              rows="3"
              placeholder="Brief overview of departments and focus areas..."
              class="w-full p-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            ></textarea>
          </div>

          <label class="inline-flex items-center gap-2.5 cursor-pointer pt-1">
            <input
              v-model="facultyForm.is_active"
              type="checkbox"
              class="w-4 h-4 rounded border-[#D1D5DB] accent-[#781D2B]"
            />
            <span class="font-medium text-[#252525]">
              Active (visible in student application catalog)
            </span>
          </label>
        </div>

        <div class="px-6 py-4 bg-[#FAFAFB] border-t border-[#EBECEF] flex justify-end gap-2.5">
          <button
            type="button"
            class="px-4 py-2 rounded-xl border border-[#E2E4E9] bg-white text-[13px] font-semibold text-[#374151] hover:bg-[#F5F6F8] cursor-pointer"
            @click="closeFacultyModal"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="isSubmitting"
            class="px-5 py-2 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-50 text-white text-[13px] font-semibold cursor-pointer"
          >
            {{
              isSubmitting
                ? 'Saving…'
                : editingFacultyId !== null
                  ? 'Save Changes'
                  : 'Create Faculty'
            }}
          </button>
        </div>
        </form>
      </div>
    </ModalTransition>

    <!-- Create / Edit Major Modal -->
    <ModalTransition>
      <div
        v-if="majorModalOpen"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        @click.self="closeMajorModal"
      >
        <form
          class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-2xl w-full max-w-lg overflow-hidden"
          @submit.prevent="handleSubmitMajor"
        >
        <div class="px-6 py-4 border-b border-[#EBECEF] flex items-center justify-between">
          <div>
            <h3 class="text-[17px] font-bold text-[#252525]">
              {{ editingMajorId !== null ? 'Edit Major' : 'Create New Major' }}
            </h3>
            <p class="text-[12px] text-[#6B7280] mt-0.5">
              Assign parent faculty, degree level, and study shifts.
            </p>
          </div>
          <button
            type="button"
            class="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F5F6F8] hover:text-[#252525] cursor-pointer"
            @click="closeMajorModal"
          >
            ✕
          </button>
        </div>

        <div class="p-6 space-y-4 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Parent Faculty *
            </label>
            <select
              v-model.number="majorForm.faculty_id"
              required
              class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            >
              <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
                {{ fac.name }}
              </option>
            </select>
          </div>

          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Major Name *
            </label>
            <input
              v-model="majorForm.name"
              type="text"
              required
              placeholder="e.g. Computer Science"
              class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            />
          </div>

          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Degree Level *
            </label>
            <select
              v-model="majorForm.degree_level"
              class="w-full h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            >
              <option value="Bachelor's Degree">Bachelor's Degree</option>
              <option value="Master's Degree">Master's Degree</option>
              <option value="Diploma / Foundation">Diploma / Foundation</option>
            </select>
          </div>

          <div class="rounded-xl bg-[#FAFAFB] border border-[#E2E4E9] p-3.5 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-[12px] font-semibold text-[#374151]">
                Study Shifts * ({{ majorForm.study_modes.length }} selected)
              </span>
              <button
                type="button"
                class="text-[11.5px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                @click="selectAllMajorStudyModes"
              >
                Select all
              </button>
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="mode in selectableStudyModes"
                :key="mode"
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[12px] font-semibold transition-colors cursor-pointer"
                :class="
                  majorForm.study_modes.includes(mode)
                    ? 'bg-[#FDF7F8] border-[#781D2B] text-[#781D2B]'
                    : 'bg-white border-[#D1D5DB] text-[#4B5563] hover:border-[#9CA3AF]'
                "
                @click="toggleMajorStudyMode(mode)"
              >
                <span
                  class="w-3.5 h-3.5 rounded border flex items-center justify-center text-[10px] leading-none"
                  :class="
                    majorForm.study_modes.includes(mode)
                      ? 'bg-[#781D2B] border-[#781D2B] text-white'
                      : 'bg-white border-[#9CA3AF]'
                  "
                >
                  <template v-if="majorForm.study_modes.includes(mode)">✓</template>
                </span>
                <span>{{ mode }}</span>
              </button>
            </div>
          </div>

          <label class="inline-flex items-center gap-2.5 cursor-pointer pt-1">
            <input
              v-model="majorForm.is_active"
              type="checkbox"
              class="w-4 h-4 rounded border-[#D1D5DB] accent-[#781D2B]"
            />
            <span class="font-medium text-[#252525]">
              Active (students can apply to this major)
            </span>
          </label>
        </div>

        <div class="px-6 py-4 bg-[#FAFAFB] border-t border-[#EBECEF] flex justify-end gap-2.5">
          <button
            type="button"
            class="px-4 py-2 rounded-xl border border-[#E2E4E9] bg-white text-[13px] font-semibold text-[#374151] hover:bg-[#F5F6F8] cursor-pointer"
            @click="closeMajorModal"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="isSubmitting"
            class="px-5 py-2 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-50 text-white text-[13px] font-semibold cursor-pointer"
          >
            {{
              isSubmitting
                ? 'Saving…'
                : editingMajorId !== null
                  ? 'Save Changes'
                  : 'Create Major'
            }}
          </button>
        </div>
        </form>
      </div>
    </ModalTransition>

    <!-- Confirm Delete Verification Modal -->
    <ConfirmDeleteModal
      :open="deleteTarget !== null"
      :title="deleteTarget?.kind === 'faculty' ? 'Delete Faculty?' : 'Delete Major?'"
      :description="
        deleteTarget?.kind === 'faculty'
          ? 'This faculty will be removed from the academic catalog. You will have a few seconds to undo after confirming.'
          : 'This major will be removed from the academic catalog. You will have a few seconds to undo after confirming.'
      "
      :item-label="deleteTarget?.item.name || ''"
      :confirm-label="
        deleteTarget?.kind === 'faculty'
          ? 'Yes, Delete Faculty'
          : 'Yes, Delete Major'
      "
      @cancel="cancelDeleteModal"
      @confirm="confirmDeleteItem"
    />

    <!-- Undo Delete Toast -->
    <UndoToast
      :visible="pendingDelete !== null"
      :message="
        pendingDelete
          ? `Deleted ${pendingDelete.kind} &quot;${pendingDelete.label}&quot;`
          : ''
      "
      :seconds-left="pendingDelete?.secondsLeft ?? 0"
      :total-seconds="UNDO_SECONDS"
      @undo="undoPendingDelete"
      @dismiss="commitPendingDelete"
    />
  </section>
</template>
