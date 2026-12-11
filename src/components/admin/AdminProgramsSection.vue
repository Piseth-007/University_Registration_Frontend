<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import ConfirmDeleteModal from './ConfirmDeleteModal.vue'
import UndoToast from './UndoToast.vue'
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

const majorFacultyFilter = ref<number | 'ALL'>('ALL')
const majorSearch = ref('')

const majorsCountByFaculty = computed(() => {
  const counts = new Map<number, number>()
  for (const maj of props.majors) {
    counts.set(maj.faculty_id, (counts.get(maj.faculty_id) ?? 0) + 1)
  }
  return counts
})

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
  if (pendingDelete.value?.kind === 'faculty') {
    const hiddenId = pendingDelete.value.id
    return props.faculties.filter((f) => f.id !== hiddenId)
  }
  return props.faculties
})

const filteredMajors = computed(() => {
  const q = majorSearch.value.trim().toLowerCase()
  const hiddenMajorId =
    pendingDelete.value?.kind === 'major' ? pendingDelete.value.id : null
  return props.majors.filter((maj) => {
    if (hiddenMajorId !== null && maj.id === hiddenMajorId) return false
    const matchFac =
      majorFacultyFilter.value === 'ALL' || maj.faculty_id === majorFacultyFilter.value
    const matchQuery =
      !q ||
      maj.name.toLowerCase().includes(q) ||
      (maj.faculty?.name || '').toLowerCase().includes(q) ||
      maj.degree_level.toLowerCase().includes(q) ||
      getMajorStudyModes(maj).some((mode) => mode.toLowerCase().includes(q))
    return matchFac && matchQuery
  })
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

  if (target.kind === 'faculty' && editingFacultyId.value === target.item.id) {
    cancelEditFaculty()
  }
  if (target.kind === 'major' && editingMajorId.value === target.item.id) {
    cancelEditMajor()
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
  successMsg.value = `Restored ${current.kind} "${current.label}".`
}

onBeforeUnmount(() => {
  if (pendingDelete.value) {
    void commitPendingDelete()
  }
})

// --- Create / Edit Faculty ---
const editingFacultyId = ref<number | null>(null)
const facultyForm = reactive({
  name: '',
  short_name: '',
  description: '',
})

function startEditFaculty(fac: ApiFaculty) {
  editingFacultyId.value = fac.id
  facultyForm.name = fac.name
  facultyForm.short_name = fac.short_name
  facultyForm.description = fac.description || ''
  errorMsg.value = ''
  successMsg.value = ''
}

function cancelEditFaculty() {
  editingFacultyId.value = null
  facultyForm.name = ''
  facultyForm.short_name = ''
  facultyForm.description = ''
}

async function handleSubmitFaculty() {
  if (!facultyForm.name.trim() || !facultyForm.short_name.trim()) {
    errorMsg.value = 'Faculty name and short name are required.'
    return
  }
  errorMsg.value = ''
  successMsg.value = ''
  isSubmitting.value = true
  try {
    if (editingFacultyId.value !== null) {
      await updateFacultyApi(editingFacultyId.value, {
        name: facultyForm.name.trim(),
        short_name: facultyForm.short_name.trim(),
        description: facultyForm.description.trim() || null,
      })
      successMsg.value = 'Faculty updated successfully.'
      cancelEditFaculty()
    } else {
      await createFacultyApi({
        name: facultyForm.name.trim(),
        short_name: facultyForm.short_name.trim(),
        description: facultyForm.description.trim() || undefined,
      })
      facultyForm.name = ''
      facultyForm.short_name = ''
      facultyForm.description = ''
      successMsg.value = 'Faculty created successfully.'
    }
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
  successMsg.value = ''
  try {
    await updateFacultyApi(fac.id, { is_active: !fac.is_active })
    successMsg.value = `${fac.name} marked as ${!fac.is_active ? 'active' : 'inactive'}.`
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Failed to update faculty status.'
  }
}

// --- Create / Edit Major ---
const editingMajorId = ref<number | null>(null)
const majorForm = reactive({
  faculty_id: 0,
  name: '',
  degree_level: "Bachelor's Degree",
  study_modes: ['Morning'] as string[],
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

watch(
  () => props.faculties,
  (list) => {
    if (!majorForm.faculty_id && list[0]) {
      majorForm.faculty_id = list[0].id
    }
  },
  { immediate: true },
)

function startEditMajor(maj: ApiMajor) {
  editingMajorId.value = maj.id
  majorForm.faculty_id = maj.faculty_id
  majorForm.name = maj.name
  majorForm.degree_level = maj.degree_level
  const assignedModes = getMajorStudyModes(maj)
  majorForm.study_modes = assignedModes.length > 0 ? [...assignedModes] : ['Morning']
  errorMsg.value = ''
  successMsg.value = ''
}

function cancelEditMajor() {
  editingMajorId.value = null
  majorForm.name = ''
  majorForm.study_modes = ['Morning']
  if (props.faculties[0]) {
    majorForm.faculty_id = props.faculties[0].id
  }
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
  successMsg.value = ''
  isSubmitting.value = true
  try {
    const selectedModes = [...majorForm.study_modes]
    if (editingMajorId.value !== null) {
      await updateMajorApi(editingMajorId.value, {
        faculty_id: majorForm.faculty_id,
        name: majorForm.name.trim(),
        degree_level: majorForm.degree_level,
        study_modes: selectedModes,
      })
      successMsg.value = 'Major updated successfully.'
      cancelEditMajor()
    } else {
      await createMajorApi({
        faculty_id: majorForm.faculty_id,
        name: majorForm.name.trim(),
        degree_level: majorForm.degree_level,
        study_modes: selectedModes,
      })
      majorForm.name = ''
      majorForm.study_modes = ['Morning']
      successMsg.value = 'Major created successfully.'
    }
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
  successMsg.value = ''
  try {
    await updateMajorApi(maj.id, { is_active: !maj.is_active })
    successMsg.value = `${maj.name} marked as ${!maj.is_active ? 'active' : 'inactive'}.`
    emit('refresh')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Failed to update major status.'
  }
}
</script>

<template>
  <section class="space-y-6">
    <div
      v-if="errorMsg"
      class="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
    >
      {{ errorMsg }}
    </div>
    <div
      v-if="successMsg"
      class="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-[13px]"
    >
      {{ successMsg }}
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <!-- Faculties Card -->
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-[16px] font-bold">Faculties ({{ faculties.length }})</h2>
            <p class="text-[12px] text-[#6B7280]">
              Create, edit, activate/deactivate, or remove academic faculties.
            </p>
          </div>
          <button
            type="button"
            class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
            @click="emit('refresh')"
          >
            {{ isLoading ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        <form
          class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F9FAFB] p-3.5 rounded-xl border border-[#EBECEF]"
          @submit.prevent="handleSubmitFaculty"
        >
          <div
            v-if="editingFacultyId !== null"
            class="sm:col-span-2 flex items-center justify-between text-[12px] font-semibold text-[#781D2B]"
          >
            <span>Editing Faculty #{{ editingFacultyId }}</span>
            <button
              type="button"
              class="text-[#6B7280] hover:text-[#252525] cursor-pointer"
              @click="cancelEditFaculty"
            >
              Cancel
            </button>
          </div>
          <input
            v-model="facultyForm.name"
            type="text"
            placeholder="Faculty Name (e.g. Faculty of Law)"
            class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl"
          />
          <input
            v-model="facultyForm.short_name"
            type="text"
            placeholder="Short Name (e.g. Law)"
            class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl"
          />
          <input
            v-model="facultyForm.description"
            type="text"
            placeholder="Short description (optional)"
            class="sm:col-span-2 px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl"
          />
          <button
            type="submit"
            :disabled="isSubmitting"
            class="sm:col-span-2 py-2 px-4 bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-60 text-white text-[13px] font-semibold rounded-xl cursor-pointer"
          >
            {{ editingFacultyId !== null ? 'Save Faculty Changes' : '+ Add Faculty' }}
          </button>
        </form>

        <div v-if="isLoading && visibleFaculties.length === 0" class="text-[13px] text-[#6B7280] py-4">
          Loading faculties...
        </div>
        <div v-else-if="visibleFaculties.length === 0" class="text-[13px] text-[#6B7280] py-4">
          No faculties found. Add your first faculty above.
        </div>
        <ul v-else class="divide-y divide-[#EBECEF]">
          <li
            v-for="fac in visibleFaculties"
            :key="fac.id"
            class="py-3 flex items-center justify-between gap-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="text-[13.5px] font-semibold text-[#252525] truncate">{{ fac.name }}</p>
                <span
                  class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0"
                  :class="
                    fac.is_active
                      ? 'bg-[#F0FDF4] text-[#166534]'
                      : 'bg-[#F3F4F6] text-[#6B7280]'
                  "
                >
                  {{ fac.is_active ? 'Active' : 'Inactive' }}
                </span>
              </div>
              <p class="text-[12px] text-[#6B7280]">
                {{ fac.short_name }} • {{ majorsCountByFaculty.get(fac.id) ?? fac.majors_count ?? 0 }} majors
              </p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="px-2.5 py-1 text-[11.5px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] rounded-lg transition-colors cursor-pointer"
                @click="startEditFaculty(fac)"
              >
                Edit
              </button>
              <button
                type="button"
                class="px-2.5 py-1 text-[11.5px] font-semibold text-[#781D2B] bg-[#FDF7F8] border border-[#EBCFD4] hover:bg-[#FCECEE] rounded-lg transition-colors cursor-pointer"
                @click="handleToggleFacultyActive(fac)"
              >
                {{ fac.is_active ? 'Deactivate' : 'Activate' }}
              </button>
              <button
                type="button"
                class="px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                @click="requestDeleteFaculty(fac)"
              >
                Delete
              </button>
            </div>
          </li>
        </ul>
      </div>

      <!-- Majors Card -->
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-[16px] font-bold">
              Majors ({{ filteredMajors.length }} / {{ majors.length }})
            </h2>
            <p class="text-[12px] text-[#6B7280]">
              Manage degree programs offered under each faculty.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <input
              v-model="majorSearch"
              type="search"
              placeholder="Filter majors..."
              class="px-3 py-1.5 text-[12px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl"
            />
            <select
              v-model="majorFacultyFilter"
              class="px-3 py-1.5 text-[12px] bg-white border border-[#D1D5DB] rounded-xl"
            >
              <option value="ALL">All Faculties</option>
              <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
                {{ fac.short_name || fac.name }}
              </option>
            </select>
          </div>
        </div>

        <form
          class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F9FAFB] p-3.5 rounded-xl border border-[#EBECEF]"
          @submit.prevent="handleSubmitMajor"
        >
          <div
            v-if="editingMajorId !== null"
            class="sm:col-span-2 flex items-center justify-between text-[12px] font-semibold text-[#781D2B]"
          >
            <span>Editing Major #{{ editingMajorId }}</span>
            <button
              type="button"
              class="text-[#6B7280] hover:text-[#252525] cursor-pointer"
              @click="cancelEditMajor"
            >
              Cancel
            </button>
          </div>
          <select
            v-model.number="majorForm.faculty_id"
            class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl"
          >
            <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
              {{ fac.name }}
            </option>
          </select>
          <input
            v-model="majorForm.name"
            type="text"
            placeholder="Major Name"
            class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl"
          />
          <select
            v-model="majorForm.degree_level"
            class="sm:col-span-2 px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl"
          >
            <option value="Bachelor's Degree">Bachelor's Degree</option>
            <option value="Master's Degree">Master's Degree</option>
            <option value="Diploma / Foundation">Diploma / Foundation</option>
          </select>
          <div class="sm:col-span-2 bg-white border border-[#D1D5DB] rounded-xl p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[12px] font-semibold text-[#374151]">
                Assigned Study Modes ({{ majorForm.study_modes.length }} selected)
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
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-semibold transition-colors cursor-pointer"
                :class="
                  majorForm.study_modes.includes(mode)
                    ? 'bg-[#FDF7F8] border-[#781D2B] text-[#781D2B]'
                    : 'bg-[#F9FAFB] border-[#D1D5DB] text-[#4B5563] hover:border-[#9CA3AF]'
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
          <button
            type="submit"
            :disabled="isSubmitting"
            class="sm:col-span-2 py-2 px-4 bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-60 text-white text-[13px] font-semibold rounded-xl cursor-pointer"
          >
            {{ editingMajorId !== null ? 'Save Major Changes' : '+ Add Major' }}
          </button>
        </form>

        <div v-if="isLoading && majors.length === 0" class="text-[13px] text-[#6B7280] py-4">
          Loading majors...
        </div>
        <div v-else-if="filteredMajors.length === 0" class="text-[13px] text-[#6B7280] py-4">
          No majors match the current filter.
        </div>
        <ul v-else class="divide-y divide-[#EBECEF]">
          <li
            v-for="maj in filteredMajors"
            :key="maj.id"
            class="py-3 flex items-center justify-between gap-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="text-[13.5px] font-semibold text-[#252525] truncate">{{ maj.name }}</p>
                <span
                  class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0"
                  :class="
                    maj.is_active
                      ? 'bg-[#F0FDF4] text-[#166534]'
                      : 'bg-[#F3F4F6] text-[#6B7280]'
                  "
                >
                  {{ maj.is_active ? 'Active' : 'Inactive' }}
                </span>
              </div>
              <p class="text-[12px] text-[#6B7280]">
                {{ maj.faculty?.name || 'Unassigned Faculty' }} • {{ maj.degree_level }}
              </p>
              <div class="flex flex-wrap items-center gap-1 mt-1">
                <span
                  v-for="mode in getMajorStudyModes(maj)"
                  :key="mode"
                  class="px-2 py-0.5 rounded-md bg-[#F3F4F6] border border-[#E5E7EB] text-[10.5px] font-medium text-[#374151]"
                >
                  {{ mode }}
                </span>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="px-2.5 py-1 text-[11.5px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] rounded-lg transition-colors cursor-pointer"
                @click="startEditMajor(maj)"
              >
                Edit
              </button>
              <button
                type="button"
                class="px-2.5 py-1 text-[11.5px] font-semibold text-[#781D2B] bg-[#FDF7F8] border border-[#EBCFD4] hover:bg-[#FCECEE] rounded-lg transition-colors cursor-pointer"
                @click="handleToggleMajorActive(maj)"
              >
                {{ maj.is_active ? 'Deactivate' : 'Activate' }}
              </button>
              <button
                type="button"
                class="px-2.5 py-1 text-[11.5px] font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                @click="requestDeleteMajor(maj)"
              >
                Delete
              </button>
            </div>
          </li>
        </ul>
      </div>
    </div>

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
      :confirm-label="deleteTarget?.kind === 'faculty' ? 'Yes, Delete Faculty' : 'Yes, Delete Major'"
      @cancel="cancelDeleteModal"
      @confirm="confirmDeleteItem"
    />

    <!-- Undo Delete Toast -->
    <UndoToast
      :visible="pendingDelete !== null"
      :message="pendingDelete ? `Deleted ${pendingDelete.kind} &quot;${pendingDelete.label}&quot;` : ''"
      :seconds-left="pendingDelete?.secondsLeft ?? 0"
      :total-seconds="UNDO_SECONDS"
      @undo="undoPendingDelete"
      @dismiss="commitPendingDelete"
    />
  </section>
</template>
