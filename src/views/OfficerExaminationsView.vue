<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import ModalTransition from '../components/common/ModalTransition.vue'
import NumberPopIn from '../components/common/NumberPopIn.vue'
import SkeletonReveal from '../components/common/SkeletonReveal.vue'
import { t } from '../i18n'
import { ApiError, isAbortError } from '../services/api'
import {
  assignExaminationApplicantsApi,
  createAdminExaminationApi,
  deleteAdminExaminationApi,
  fetchAdminExaminationAssignmentsApi,
  fetchAdminExaminationByIdApi,
  fetchAdminExaminationsApi,
  publishExaminationResultsApi,
  recordExaminationScoresApi,
  updateAdminExaminationApi,
  type AdminExaminationPayload,
  type ApiAdminExamination,
  type ApiAdminExaminationAssignment,
} from '../services/examinationService'
import {
  fetchAdminApplicationsApi,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import { fetchMajorsApi, type ApiMajor } from '../services/programService'
import { assignedStaffFaculty, assignedStaffFacultyId } from '../stores/auth'

const isLoading = ref(true)
const errorMessage = ref('')
const toastMessage = ref('')

const examinations = ref<ApiAdminExamination[]>([])
const selectedExam = ref<ApiAdminExamination | null>(null)
const rosterAssignments = ref<ApiAdminExaminationAssignment[]>([])
const rosterMeta = ref({ current_page: 1, last_page: 1, per_page: 25, total: 0 })
const rosterSearch = ref('')
const rosterPage = ref(1)
const isLoadingRoster = ref(false)
const majors = ref<ApiMajor[]>([])
const approvedApps = ref<ApiAdminApplication[]>([])
let rosterAbortController: AbortController | null = null
let rosterSearchTimer: ReturnType<typeof setTimeout> | null = null

// Create / Edit Examination Modal
const examModalOpen = ref(false)
const editingExamId = ref<number | null>(null)
const isSavingExam = ref(false)
const examForm = ref<AdminExaminationPayload>({
  academic_year: '2026-2027',
  faculty_id: assignedStaffFacultyId.value,
  major_id: null,
  name: '',
  exam_date: '',
  start_time: '08:00',
  end_time: '11:00',
  session_name: 'Morning Session',
  center_name: 'Main Campus',
  building: 'Building A',
  room_number: 'A-101',
  center_address: '',
  status: 'scheduled',
})

// Assign Applicant Modal
const assignModalOpen = ref(false)
const assignAppId = ref<number | ''>('')
const assignSeatNumber = ref('')
const assignRoomNumber = ref('')
const isAssigning = ref(false)

// Record Scores Modal
const scoreTarget = ref<ApiAdminExaminationAssignment | null>(null)
const scoreAttendance = ref<'assigned' | 'present' | 'absent'>('present')
const scoreResultStatus = ref<'pending' | 'accepted' | 'not_accepted'>('accepted')
const scoreOverallGrade = ref('')
const scoreRemarks = ref('')
const scoreRows = ref<Array<{ subject_name: string; obtained_score: number; maximum_score: number }>>([])
const isSavingScores = ref(false)

function showToast(msg: string) {
  toastMessage.value = msg
  setTimeout(() => {
    if (toastMessage.value === msg) toastMessage.value = ''
  }, 4500)
}

async function loadExaminations(keepSelectedId?: number) {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await fetchAdminExaminationsApi({ per_page: 50 })
    examinations.value = res.data
    const targetId = keepSelectedId ?? selectedExam.value?.id ?? res.data[0]?.id
    if (targetId) {
      await selectExamination(targetId)
    } else {
      selectedExam.value = null
    }
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to load examinations.'
  } finally {
    isLoading.value = false
  }
}

async function selectExamination(examId: number, resetPage = true) {
  if (resetPage) {
    rosterPage.value = 1
    rosterSearch.value = ''
  }
  isLoadingRoster.value = true
  try {
    const [examRes, assignmentsRes] = await Promise.all([
      fetchAdminExaminationByIdApi(examId),
      fetchAdminExaminationAssignmentsApi(examId, {
        search: rosterSearch.value.trim() || undefined,
        page: rosterPage.value,
        per_page: 25,
      }),
    ])
    selectedExam.value = examRes.data
    rosterAssignments.value = assignmentsRes.data
    rosterMeta.value = assignmentsRes.meta
  } catch (error) {
    if (isAbortError(error)) return
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to load examination roster.'
  } finally {
    isLoadingRoster.value = false
  }
}

async function loadRosterPage(page = rosterPage.value) {
  if (!selectedExam.value) return
  rosterAbortController?.abort()
  rosterAbortController = new AbortController()
  rosterPage.value = page
  isLoadingRoster.value = true
  try {
    const res = await fetchAdminExaminationAssignmentsApi(selectedExam.value.id, {
      search: rosterSearch.value.trim() || undefined,
      page: rosterPage.value,
      per_page: 25,
      signal: rosterAbortController.signal,
    })
    rosterAssignments.value = res.data
    rosterMeta.value = res.meta
  } catch (error) {
    if (isAbortError(error)) return
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to load examination roster.'
  } finally {
    isLoadingRoster.value = false
  }
}

watch(rosterSearch, () => {
  if (!selectedExam.value) return
  if (rosterSearchTimer) clearTimeout(rosterSearchTimer)
  rosterSearchTimer = setTimeout(() => {
    void loadRosterPage(1)
  }, 300)
})

async function loadHelpers() {
  try {
    const [majRes, appRes] = await Promise.all([
      fetchMajorsApi(assignedStaffFacultyId.value ? { faculty_id: assignedStaffFacultyId.value } : undefined),
      fetchAdminApplicationsApi({ status: 'approved', per_page: 100 }),
    ])
    majors.value = majRes.data
    approvedApps.value = appRes.data
  } catch {
    // Non-blocking
  }
}

onMounted(() => {
  void Promise.all([loadExaminations(), loadHelpers()])
})

function openCreateModal() {
  editingExamId.value = null
  examForm.value = {
    academic_year: '2026-2027',
    faculty_id: assignedStaffFacultyId.value,
    major_id: null,
    name: '',
    exam_date: '',
    start_time: '08:00',
    end_time: '11:00',
    session_name: 'Morning Session',
    center_name: 'Main Campus',
    building: 'Building A',
    room_number: 'A-101',
    center_address: '',
    status: 'scheduled',
  }
  examModalOpen.value = true
}

function openEditModal(exam: ApiAdminExamination) {
  editingExamId.value = exam.id
  examForm.value = {
    academic_year: exam.academic_year,
    faculty_id: exam.faculty_id,
    major_id: exam.major_id,
    name: exam.name,
    exam_date: exam.exam_date ? exam.exam_date.slice(0, 10) : '',
    start_time: exam.start_time,
    end_time: exam.end_time,
    session_name: exam.session_name || 'Morning Session',
    center_name: exam.center_name,
    building: exam.building,
    room_number: exam.room_number,
    center_address: exam.center_address || '',
    status: exam.status,
  }
  examModalOpen.value = true
}

async function saveExamination() {
  isSavingExam.value = true
  errorMessage.value = ''
  try {
    const payload: AdminExaminationPayload = {
      ...examForm.value,
      faculty_id: assignedStaffFacultyId.value ?? examForm.value.faculty_id ?? null,
      major_id: examForm.value.major_id || null,
    }
    const res = editingExamId.value
      ? await updateAdminExaminationApi(editingExamId.value, payload)
      : await createAdminExaminationApi(payload)
    examModalOpen.value = false
    showToast(editingExamId.value ? 'Examination updated.' : 'Examination created.')
    await loadExaminations(res.data.id)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to save examination.'
  } finally {
    isSavingExam.value = false
  }
}

async function handleDeleteExam(exam: ApiAdminExamination) {
  if (!window.confirm(t(`Delete examination "${exam.name}"?`))) return
  errorMessage.value = ''
  try {
    await deleteAdminExaminationApi(exam.id)
    showToast('Examination deleted.')
    selectedExam.value = null
    await loadExaminations()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to delete examination.'
  }
}

function openAssignModal() {
  assignAppId.value = ''
  assignRoomNumber.value = selectedExam.value?.room_number || ''
  const nextSeatNum = (selectedExam.value?.assignments_count ?? rosterMeta.value.total) + 1
  assignSeatNumber.value = `S-${String(nextSeatNum).padStart(3, '0')}`
  assignModalOpen.value = true
}

async function submitAssignment() {
  if (!selectedExam.value || !assignAppId.value || !assignSeatNumber.value.trim()) return
  isAssigning.value = true
  errorMessage.value = ''
  try {
    await assignExaminationApplicantsApi(selectedExam.value.id, [
      {
        application_id: Number(assignAppId.value),
        seat_number: assignSeatNumber.value.trim(),
        room_number: assignRoomNumber.value.trim() || null,
      },
    ])
    assignModalOpen.value = false
    showToast('Applicant assigned to examination seat.')
    await loadExaminations(selectedExam.value.id)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to assign applicant.'
  } finally {
    isAssigning.value = false
  }
}

function openScoreModal(assignment: ApiAdminExaminationAssignment) {
  scoreTarget.value = assignment
  scoreAttendance.value =
    (assignment.attendance_status as 'assigned' | 'present' | 'absent') || 'present'
  scoreResultStatus.value =
    (assignment.result_status as 'pending' | 'accepted' | 'not_accepted') || 'accepted'
  scoreOverallGrade.value = assignment.overall_grade || ''
  scoreRemarks.value = assignment.remarks || ''
  scoreRows.value =
    assignment.scores && assignment.scores.length > 0
      ? assignment.scores.map((s) => ({
          subject_name: s.subject_name,
          obtained_score: Number(s.obtained_score),
          maximum_score: Number(s.maximum_score),
        }))
      : [
          { subject_name: 'Mathematics', obtained_score: 0, maximum_score: 100 },
          { subject_name: 'English', obtained_score: 0, maximum_score: 100 },
        ]
}

function addScoreRow() {
  scoreRows.value.push({ subject_name: '', obtained_score: 0, maximum_score: 100 })
}

function removeScoreRow(idx: number) {
  if (scoreRows.value.length > 1) {
    scoreRows.value.splice(idx, 1)
  }
}

async function submitScores() {
  if (!scoreTarget.value || !selectedExam.value) return
  const validRows = scoreRows.value.filter((r) => r.subject_name.trim())
  if (validRows.length === 0) {
    errorMessage.value = 'Please enter at least one subject score.'
    return
  }
  isSavingScores.value = true
  errorMessage.value = ''
  try {
    await recordExaminationScoresApi(scoreTarget.value.id, {
      attendance_status: scoreAttendance.value,
      scores: validRows,
      result_status: scoreResultStatus.value,
      overall_grade: scoreOverallGrade.value.trim() || null,
      remarks: scoreRemarks.value.trim() || null,
    })
    scoreTarget.value = null
    showToast('Examination scores recorded.')
    await selectExamination(selectedExam.value.id)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to save examination scores.'
  } finally {
    isSavingScores.value = false
  }
}

async function handlePublishResults() {
  if (!selectedExam.value) return
  if (
    !window.confirm(
      t(`Publish official results for "${selectedExam.value.name}"? Students will be notified.`),
    )
  ) {
    return
  }
  errorMessage.value = ''
  try {
    await publishExaminationResultsApi(selectedExam.value.id)
    showToast('Examination results published and students notified.')
    await loadExaminations(selectedExam.value.id)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to publish results.'
  }
}

function examStatusBadge(status: string): string {
  switch (status) {
    case 'results_published':
      return 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
    case 'completed':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
    case 'in_progress':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
    default:
      return 'bg-[#FDF2F4] text-[#781D2B] border-[#F3D0D6]'
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          {{ assignedStaffFaculty }}
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          Entrance Examinations &amp; Scoring
        </h1>
      </div>
      <div class="flex items-center gap-2.5">
        <span v-if="toastMessage" class="px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[12.5px] font-semibold">
          {{ toastMessage }}
        </span>
        <button
          type="button"
          class="h-10 px-4 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold hover:bg-[#5E1621] cursor-pointer"
          @click="openCreateModal"
        >
          + Schedule Exam
        </button>
      </div>
    </section>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px]"
    >
      {{ errorMessage }}
    </div>

    <section class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Examinations List -->
      <div class="lg:col-span-4 bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[#EBECEF] font-bold text-[13.5px] text-[#252525]">
          Scheduled Examinations (<NumberPopIn :value="examinations.length" />)
        </div>

        <SkeletonReveal :loading="isLoading" aria-label="Loading scheduled examinations">
          <template #skeleton>
            <div class="divide-y divide-[#EBECEF]">
              <div v-for="i in 4" :key="i" class="p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="t-skel-bar h-3.5 w-44"></span>
                  <span class="t-skel-bar h-4 w-16 rounded-full"></span>
                </div>
                <span class="t-skel-bar h-3 w-36"></span>
                <span class="t-skel-bar h-2.5 w-32"></span>
              </div>
            </div>
          </template>

          <div v-if="examinations.length === 0" class="p-8 text-center text-[13px] text-[#6B7280]">
            No examinations scheduled yet. Click "+ Schedule Exam" to create one.
          </div>

          <ul v-else class="divide-y divide-[#EBECEF]">
          <li
            v-for="exam in examinations"
            :key="exam.id"
            class="p-4 cursor-pointer transition-colors"
            :class="selectedExam?.id === exam.id ? 'bg-[#FDF7F8] border-l-4 border-l-[#781D2B]' : 'hover:bg-[#FAFAFB]'"
            @click="selectExamination(exam.id)"
          >
            <div class="flex items-start justify-between gap-2">
              <p class="text-[13.5px] font-bold text-[#252525]">{{ exam.name }}</p>
              <span
                class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border shrink-0 capitalize"
                :class="examStatusBadge(exam.status)"
              >
                {{ exam.status_label || exam.status.replace('_', ' ') }}
              </span>
            </div>
            <p class="text-[12px] text-[#6B7280] mt-1">
              {{ exam.exam_date ? exam.exam_date.slice(0, 10) : 'TBA' }} • {{ exam.start_time }}–{{ exam.end_time }}
            </p>
            <p class="text-[11.5px] text-[#6B7280] mt-0.5">
              {{ exam.building }} / Room {{ exam.room_number }} • {{ exam.assignments_count ?? 0 }} assigned
            </p>
            </li>
          </ul>
        </SkeletonReveal>
      </div>

      <!-- Selected Examination Roster & Controls -->
      <div class="lg:col-span-8 bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-5">
        <div v-if="!selectedExam" class="py-16 text-center text-[13.5px] text-[#6B7280]">
          Select an examination on the left to manage seat assignments and scores.
        </div>

        <template v-else>
          <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EBECEF]">
            <div>
              <h2 class="text-[18px] font-bold text-[#252525]">{{ selectedExam.name }}</h2>
              <p class="text-[12.5px] text-[#6B7280] mt-1">
                {{ selectedExam.academic_year }} •
                {{ selectedExam.exam_date ? selectedExam.exam_date.slice(0, 10) : 'TBA' }}
                ({{ selectedExam.start_time }} – {{ selectedExam.end_time }}) •
                {{ selectedExam.center_name }}, {{ selectedExam.building }}, Room {{ selectedExam.room_number }}
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#252525] hover:bg-[#F5F6F8] cursor-pointer"
                @click="openEditModal(selectedExam)"
              >
                Edit
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl bg-[#252525] text-white text-[12px] font-semibold hover:bg-[#111827] cursor-pointer"
                @click="openAssignModal"
              >
                + Assign Applicant
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl bg-[#166534] text-white text-[12px] font-semibold hover:bg-[#14532D] cursor-pointer"
                @click="handlePublishResults"
              >
                Publish Results
              </button>
              <button
                type="button"
                class="px-3 py-1.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
                @click="handleDeleteExam(selectedExam)"
              >
                Delete
              </button>
            </div>
          </div>

          <!-- Roster Filter & Summary -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2 text-[12px] text-[#6B7280]">
              <span class="px-2.5 py-1 rounded-lg bg-[#F5F6F8] font-semibold text-[#252525]">
                Assigned: {{ selectedExam.assignments_count ?? rosterMeta.total }}
              </span>
              <span v-if="selectedExam.graded_count != null" class="px-2.5 py-1 rounded-lg bg-[#EFF6FF] font-semibold text-[#1D4ED8]">
                Graded: {{ selectedExam.graded_count }}
              </span>
              <span v-if="selectedExam.accepted_count != null" class="px-2.5 py-1 rounded-lg bg-[#ECFDF5] font-semibold text-[#166534]">
                Accepted: {{ selectedExam.accepted_count }}
              </span>
            </div>
            <input
              v-model="rosterSearch"
              type="search"
              placeholder="Search seat, name, or reference…"
              class="h-9 w-full sm:w-64 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px]"
            />
          </div>

          <!-- Roster Table -->
          <SkeletonReveal :loading="isLoadingRoster" aria-label="Loading examination roster">
            <template #skeleton>
              <div class="divide-y divide-[#EBECEF] border border-[#EBECEF] rounded-xl overflow-hidden">
                <div v-for="i in 5" :key="i" class="px-4 py-3.5 grid grid-cols-12 gap-3 items-center">
                  <div class="col-span-2 space-y-1.5">
                    <span class="t-skel-bar h-3.5 w-14"></span>
                    <span class="t-skel-bar h-2.5 w-16"></span>
                  </div>
                  <div class="col-span-4 space-y-1.5">
                    <span class="t-skel-bar h-3.5 w-36"></span>
                    <span class="t-skel-bar h-2.5 w-28"></span>
                  </div>
                  <span class="t-skel-bar col-span-2 h-3.5 w-16"></span>
                  <span class="t-skel-bar col-span-2 h-3.5 w-14"></span>
                  <div class="col-span-2 flex justify-end">
                    <span class="t-skel-box h-8 w-24"></span>
                  </div>
                </div>
              </div>
            </template>

            <div v-if="rosterAssignments.length === 0" class="py-10 text-center text-[13px] text-[#6B7280]">
              No applicants match this examination roster.
            </div>
            <div v-else class="space-y-3">
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-[#FAFAFB] border-b border-[#EBECEF] text-[11px] font-bold uppercase text-[#6B7280]">
                    <th class="px-4 py-3">Seat / Room</th>
                    <th class="px-4 py-3">Applicant</th>
                    <th class="px-4 py-3">Attendance</th>
                    <th class="px-4 py-3">Score</th>
                    <th class="px-4 py-3">Result</th>
                    <th class="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#EBECEF] text-[13px]">
                  <tr v-for="a in rosterAssignments" :key="a.id">
                    <td class="px-4 py-3 font-mono text-[12px] font-bold text-[#781D2B]">
                      {{ a.seat_number }}
                      <span class="block text-[11px] font-normal text-[#6B7280]">
                        Room {{ a.room_number || selectedExam.room_number }}
                      </span>
                    </td>
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[#252525]">
                        {{ a.application?.personal_info?.full_name_english || a.application?.user?.name || 'Applicant' }}
                      </p>
                      <p class="font-mono text-[11px] text-[#6B7280]">
                        {{ a.application?.reference_number }}
                      </p>
                    </td>
                    <td class="px-4 py-3 capitalize text-[12.5px]">{{ a.attendance_status }}</td>
                    <td class="px-4 py-3 font-semibold">
                      {{ a.total_score != null ? `${a.total_score} / ${a.max_total_score}` : '—' }}
                    </td>
                    <td class="px-4 py-3">
                      <span
                        class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                        :class="
                          a.result_status === 'accepted'
                            ? 'bg-[#ECFDF5] text-[#166534]'
                            : a.result_status === 'not_accepted'
                              ? 'bg-[#FEF2F2] text-[#991B1B]'
                              : 'bg-[#F3F4F6] text-[#4B5563]'
                        "
                      >
                        {{ a.result_status_label || a.result_status.replace('_', ' ') }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-right">
                      <button
                        type="button"
                        class="px-3 py-1.5 rounded-xl bg-[#781D2B] text-white text-[12px] font-semibold hover:bg-[#5E1621] cursor-pointer"
                        @click="openScoreModal(a)"
                      >
                        Record Scores
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              v-if="rosterMeta.last_page > 1"
              class="flex items-center justify-between pt-2 border-t border-[#EBECEF] text-[12.5px] text-[#6B7280]"
            >
              <span>
                Page {{ rosterMeta.current_page }} of {{ rosterMeta.last_page }} ({{ rosterMeta.total }} candidates)
              </span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  :disabled="rosterMeta.current_page <= 1"
                  class="px-3 py-1.5 rounded-lg border border-[#E2E4E9] font-semibold text-[#252525] disabled:opacity-40 cursor-pointer"
                  @click="loadRosterPage(rosterMeta.current_page - 1)"
                >
                  Previous
                </button>
                <button
                  type="button"
                  :disabled="rosterMeta.current_page >= rosterMeta.last_page"
                  class="px-3 py-1.5 rounded-lg border border-[#E2E4E9] font-semibold text-[#252525] disabled:opacity-40 cursor-pointer"
                  @click="loadRosterPage(rosterMeta.current_page + 1)"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
          </SkeletonReveal>
        </template>
      </div>
    </section>

    <!-- Create/Edit Examination Modal -->
    <ModalTransition>
      <div
        v-if="examModalOpen"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        @click.self="examModalOpen = false"
      >
        <form
          class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          @submit.prevent="saveExamination"
        >
        <h3 class="text-[17px] font-bold text-[#252525]">
          {{ editingExamId ? 'Edit Examination' : 'Schedule New Examination' }}
        </h3>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div class="sm:col-span-2">
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Exam Name *</label>
            <input v-model="examForm.name" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" placeholder="e.g. Science Entrance Exam 2026" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Academic Year *</label>
            <input v-model="examForm.academic_year" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Major (Optional)</label>
            <select v-model="examForm.major_id" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]">
              <option :value="null">All Faculty Majors</option>
              <option v-for="m in majors" :key="m.id" :value="m.id">{{ m.name }}</option>
            </select>
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Exam Date *</label>
            <input v-model="examForm.exam_date" type="date" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Start *</label>
              <input v-model="examForm.start_time" required class="w-full h-10 px-2.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
            </div>
            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">End *</label>
              <input v-model="examForm.end_time" required class="w-full h-10 px-2.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
            </div>
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Center Name *</label>
            <input v-model="examForm.center_name" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Building *</label>
            <input v-model="examForm.building" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Room Number *</label>
            <input v-model="examForm.room_number" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Session</label>
            <input v-model="examForm.session_name" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="px-4 py-2 rounded-xl border border-[#E2E4E9] text-[13px] font-semibold cursor-pointer" @click="examModalOpen = false">
            Cancel
          </button>
          <button type="submit" :disabled="isSavingExam" class="px-4 py-2 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold cursor-pointer">
            {{ isSavingExam ? 'Saving…' : 'Save Examination' }}
          </button>
        </div>
        </form>
      </div>
    </ModalTransition>

    <!-- Assign Applicant Modal -->
    <ModalTransition>
      <div
        v-if="assignModalOpen"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        @click.self="assignModalOpen = false"
      >
        <form
          class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-xl w-full max-w-md p-6 space-y-4"
          @submit.prevent="submitAssignment"
        >
        <h3 class="text-[17px] font-bold text-[#252525]">Assign Applicant to Exam</h3>
        <div class="space-y-3 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Approved Application *</label>
            <select v-model="assignAppId" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]">
              <option value="">Select approved applicant…</option>
              <option v-for="app in approvedApps" :key="app.id" :value="app.id">
                {{ app.reference_number }} — {{ (app.personal_info as any)?.full_name_english || app.user?.name }}
              </option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Room Number</label>
              <input v-model="assignRoomNumber" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
            </div>
            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Seat Number *</label>
              <input v-model="assignSeatNumber" required class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="px-4 py-2 rounded-xl border border-[#E2E4E9] text-[13px] font-semibold cursor-pointer" @click="assignModalOpen = false">
            Cancel
          </button>
          <button type="submit" :disabled="isAssigning" class="px-4 py-2 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold cursor-pointer">
            {{ isAssigning ? 'Assigning…' : 'Assign Seat' }}
          </button>
        </div>
        </form>
      </div>
    </ModalTransition>

    <!-- Record Scores Modal -->
    <ModalTransition>
      <div
        v-if="scoreTarget"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        @click.self="scoreTarget = null"
      >
        <form
          class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          @submit.prevent="submitScores"
        >
        <h3 class="text-[17px] font-bold text-[#252525]">
          Record Examination Scores
        </h3>
        <p class="text-[12.5px] text-[#6B7280]">
          Seat {{ scoreTarget.seat_number }} • {{ scoreTarget.application?.reference_number }}
        </p>

        <div class="grid grid-cols-2 gap-3 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Attendance</label>
            <select v-model="scoreAttendance" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]">
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="assigned">Assigned</option>
            </select>
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Result Status</label>
            <select v-model="scoreResultStatus" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]">
              <option value="accepted">Accepted</option>
              <option value="not_accepted">Not Accepted</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-[12px] font-semibold text-[#374151]">Subject Scores</label>
            <button type="button" class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer" @click="addScoreRow">
              + Add Subject
            </button>
          </div>
          <div v-for="(row, idx) in scoreRows" :key="idx" class="grid grid-cols-12 gap-2 items-center">
            <input v-model="row.subject_name" placeholder="Subject" class="col-span-6 h-9 px-2.5 rounded-lg bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px]" />
            <input v-model.number="row.obtained_score" type="number" min="0" step="0.5" placeholder="Score" class="col-span-2 h-9 px-2 rounded-lg bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px]" />
            <input v-model.number="row.maximum_score" type="number" min="1" step="0.5" placeholder="Max" class="col-span-2 h-9 px-2 rounded-lg bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px]" />
            <button type="button" class="col-span-2 text-[11.5px] text-[#991B1B] hover:underline cursor-pointer" @click="removeScoreRow(idx)">
              Remove
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Overall Grade</label>
            <input v-model="scoreOverallGrade" placeholder="e.g. A, B+, Pass" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Remarks</label>
            <input v-model="scoreRemarks" placeholder="Optional note" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="px-4 py-2 rounded-xl border border-[#E2E4E9] text-[13px] font-semibold cursor-pointer" @click="scoreTarget = null">
            Cancel
          </button>
          <button type="submit" :disabled="isSavingScores" class="px-4 py-2 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold cursor-pointer">
            {{ isSavingScores ? 'Saving…' : 'Save Scores' }}
          </button>
        </div>
        </form>
      </div>
    </ModalTransition>
  </div>
</template>
