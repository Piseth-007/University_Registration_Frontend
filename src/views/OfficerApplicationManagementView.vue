<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import NumberPopIn from '../components/common/NumberPopIn.vue'
import SkeletonReveal from '../components/common/SkeletonReveal.vue'
import { navigateTo } from '../router'
import { ApiError, isAbortError } from '../services/api'
import {
  fetchAdminApplicationsApi,
  type AdminApplicationListResponse,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import { fetchMajorsApi, type ApiMajor } from '../services/programService'
import { assignedStaffFaculty, assignedStaffFacultyId } from '../stores/auth'
import { officerGlobalSearchQuery } from '../stores/officerPortal'

const searchQuery = ref('')
const statusFilter = ref('ALL')
const paymentFilter = ref('ALL')
const majorFilter = ref('ALL')
const academicYearFilter = ref('ALL')
const sortDirection = ref<'newest' | 'oldest'>('newest')
const currentPage = ref(1)
const perPage = 15

const isLoading = ref(true)
const errorMessage = ref('')
const applications = ref<ApiAdminApplication[]>([])
const summary = ref<NonNullable<AdminApplicationListResponse['summary']>>({
  total: 0,
  draft: 0,
  submitted: 0,
  under_review: 0,
  need_correction: 0,
  resubmitted: 0,
  approved: 0,
  rejected: 0,
})
const hasLoadedSummary = ref(false)
const meta = ref({
  current_page: 1,
  last_page: 1,
  per_page: 15,
  total: 0,
})
const majors = ref<ApiMajor[]>([])

let searchTimer: ReturnType<typeof setTimeout> | null = null
let activeAbortController: AbortController | null = null

async function loadApplications(refreshSummary = !hasLoadedSummary.value) {
  activeAbortController?.abort()
  activeAbortController = new AbortController()
  isLoading.value = true
  errorMessage.value = ''
  try {
    const combinedSearch = searchQuery.value.trim() || officerGlobalSearchQuery.value.trim()
    const res = await fetchAdminApplicationsApi({
      status: statusFilter.value,
      payment_status: paymentFilter.value,
      major_id: majorFilter.value,
      academic_year: academicYearFilter.value,
      search: combinedSearch || undefined,
      sort: sortDirection.value,
      page: currentPage.value,
      per_page: perPage,
      include_summary: refreshSummary,
      signal: activeAbortController.signal,
    })
    applications.value = res.data
    if (res.summary) {
      summary.value = res.summary
      hasLoadedSummary.value = true
    }
    meta.value = res.meta
  } catch (error) {
    if (isAbortError(error)) return
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to load applications from the server.'
  } finally {
    isLoading.value = false
  }
}

async function loadFacultyMajors() {
  try {
    const res = await fetchMajorsApi(
      assignedStaffFacultyId.value ? { faculty_id: assignedStaffFacultyId.value } : undefined,
    )
    majors.value = res.data
  } catch {
    // Non-blocking
  }
}

watch([statusFilter, paymentFilter, majorFilter, academicYearFilter, sortDirection], () => {
  currentPage.value = 1
  void loadApplications()
})

watch([searchQuery, officerGlobalSearchQuery], () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    currentPage.value = 1
    void loadApplications()
  }, 300)
})

onMounted(() => {
  void Promise.all([loadApplications(), loadFacultyMajors()])
})

function resetFilters() {
  searchQuery.value = ''
  officerGlobalSearchQuery.value = ''
  statusFilter.value = 'ALL'
  paymentFilter.value = 'ALL'
  majorFilter.value = 'ALL'
  academicYearFilter.value = 'ALL'
  sortDirection.value = 'newest'
  currentPage.value = 1
  void loadApplications()
}

function goToPage(page: number) {
  if (page < 1 || page > meta.value.last_page) return
  currentPage.value = page
  void loadApplications()
}

function getApplicantName(app: ApiAdminApplication): string {
  const p = app.personal_info as { full_name_english?: string } | null
  return p?.full_name_english || app.user?.name || 'Applicant'
}

function getApplicantKhmerName(app: ApiAdminApplication): string {
  const p = app.personal_info as { full_name_khmer?: string } | null
  return p?.full_name_khmer || ''
}

function getBacIIGrade(app: ApiAdminApplication): string {
  const a = app.academic_background as { bacll_grade?: string } | null
  return a?.bacll_grade || '—'
}

function getHighSchool(app: ApiAdminApplication): string {
  const a = app.academic_background as { high_school_name_khmer?: string } | null
  return a?.high_school_name_khmer || '—'
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'approved':
      return 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
    case 'under_review':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
    case 'need_correction':
      return 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
    case 'resubmitted':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
    case 'rejected':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
    default:
      return 'bg-[#FDF2F4] text-[#781D2B] border-[#F3D0D6]'
  }
}

function paymentBadgeClass(status?: string | null): string {
  switch (status) {
    case 'verified':
      return 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
    case 'submitted':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
    case 'rejected':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
    default:
      return 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]'
  }
}

function exportCsv() {
  const headers = [
    'Reference Number',
    'Applicant Name',
    'Email',
    'Major',
    'Study Mode',
    'BacII Grade',
    'High School',
    'Payment Status',
    'Status',
    'Exam Code',
    'Submitted At',
  ]
  const rows = applications.value.map((app) => [
    app.reference_number,
    getApplicantName(app),
    app.user?.email || '',
    app.major?.name || '',
    app.study_mode || '',
    getBacIIGrade(app),
    getHighSchool(app),
    app.payment_status || 'pending',
    app.status_label,
    app.exam_code || '',
    app.submitted_at || '',
  ])
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `applications-page-${meta.value.current_page}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const kpiCards = computed(() => [
  { label: 'Total Submitted', value: summary.value.total, tone: 'text-[#781D2B]' },
  {
    label: 'Awaiting Review',
    value: summary.value.submitted + summary.value.resubmitted,
    tone: 'text-[#1D4ED8]',
  },
  {
    label: 'Under Review / Correction',
    value: summary.value.under_review + summary.value.need_correction,
    tone: 'text-[#B45309]',
  },
  { label: 'Approved', value: summary.value.approved, tone: 'text-[#166534]' },
])
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <section
      class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
    >
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          {{ assignedStaffFaculty }}
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          Applications Queue
        </h1>
       
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          class="h-10 px-4 rounded-xl border border-[#E2E4E9] bg-white text-[13px] font-semibold text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B] transition-colors cursor-pointer"
          @click="exportCsv"
        >
          Export CSV
        </button>
        <button
          type="button"
          class="h-10 px-4 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold hover:bg-[#5E1621] transition-colors cursor-pointer"
          @click="loadApplications(true)"
        >
          Refresh
        </button>
      </div>
    </section>

    <!-- Live KPI Summary -->
    <section class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        v-for="card in kpiCards"
        :key="card.label"
        class="bg-white rounded-2xl border border-[#E2E4E9] p-5"
      >
        <p class="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          {{ card.label }}
        </p>
        <p class="text-[26px] font-bold mt-1.5" :class="card.tone">
          <NumberPopIn :value="card.value" />
        </p>
      </div>
    </section>

    <!-- Filters Bar -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search ref, name, email, phone..."
          class="lg:col-span-2 h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
        />

        <select
          v-model="statusFilter"
          class="h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="resubmitted">Resubmitted</option>
          <option value="under_review">Under Review</option>
          <option value="need_correction">Need Correction</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <select
          v-model="paymentFilter"
          class="h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
        >
          <option value="ALL">All Payments</option>
          <option value="unpaid">Unpaid</option>
          <option value="submitted">Receipt Submitted</option>
          <option value="verified">Payment Verified</option>
          <option value="rejected">Payment Rejected</option>
        </select>

        <select
          v-model="majorFilter"
          class="h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
        >
          <option value="ALL">All Majors</option>
          <option v-for="m in majors" :key="m.id" :value="String(m.id)">
            {{ m.name }}
          </option>
        </select>

        <div class="flex gap-2">
          <select
            v-model="academicYearFilter"
            class="flex-1 h-10 px-2.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
          >
            <option value="ALL">All Years</option>
            <option value="2026-2027">2026-2027</option>
            <option value="2025-2026">2025-2026</option>
          </select>
          <button
            type="button"
            class="h-10 px-3 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#555555] hover:bg-[#F5F6F8] cursor-pointer"
            @click="resetFilters"
          >
            Reset
          </button>
        </div>
      </div>
    </section>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px]"
    >
      {{ errorMessage }}
    </div>

    <!-- Applications Table -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden">
      <div class="px-6 py-4 border-b border-[#EBECEF] flex items-center justify-between gap-3">
        <p class="text-[13px] font-semibold text-[#252525]">
          Showing {{ applications.length }} of {{ meta.total }} applications
        </p>
        <select
          v-model="sortDirection"
          class="h-8 px-2.5 rounded-lg border border-[#E2E4E9] text-[12px] bg-[#FAFAFB]"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </select>
      </div>

      <SkeletonReveal :loading="isLoading" aria-label="Loading applications">
        <template #skeleton>
          <div class="divide-y divide-[#EBECEF]">
            <div
              v-for="i in 6"
              :key="i"
              class="px-5 py-4 grid grid-cols-12 gap-4 items-center"
            >
              <div class="col-span-2 space-y-1.5">
                <span class="t-skel-bar h-3.5 w-24"></span>
                <span class="t-skel-bar h-2.5 w-16"></span>
              </div>
              <div class="col-span-3 space-y-1.5">
                <span class="t-skel-bar h-3.5 w-36"></span>
                <span class="t-skel-bar h-2.5 w-44"></span>
              </div>
              <div class="col-span-2 space-y-1.5">
                <span class="t-skel-bar h-3.5 w-28"></span>
                <span class="t-skel-bar h-2.5 w-16"></span>
              </div>
              <div class="col-span-2 space-y-1.5">
                <span class="t-skel-bar h-3.5 w-14"></span>
                <span class="t-skel-bar h-2.5 w-28"></span>
              </div>
              <div class="col-span-2 flex gap-2">
                <span class="t-skel-bar h-5 w-16 rounded-full"></span>
                <span class="t-skel-bar h-5 w-20 rounded-full"></span>
              </div>
              <div class="col-span-1 flex justify-end">
                <span class="t-skel-box h-8 w-20"></span>
              </div>
            </div>
          </div>
        </template>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-[#FAFAFB] border-b border-[#EBECEF] text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                <th class="px-5 py-3.5">Application</th>
                <th class="px-5 py-3.5">Applicant</th>
                <th class="px-5 py-3.5">Program &amp; Mode</th>
                <th class="px-5 py-3.5">BacII / School</th>
                <th class="px-5 py-3.5">Payment</th>
                <th class="px-5 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#EBECEF] text-[13px]">
              <tr v-if="applications.length === 0">
                <td colspan="7" class="px-5 py-10 text-center text-[#6B7280]">
                  No applications match your current filters.
                </td>
              </tr>
            <tr
              v-for="app in applications"
              :key="app.id"
              class="hover:bg-[#FAFAFB] transition-colors"
            >
              <td class="px-5 py-3.5">
                <p class="font-mono text-[12.5px] font-bold text-[#781D2B]">
                  {{ app.reference_number }}
                </p>
                <p class="text-[11px] text-[#6B7280]">
                  {{ app.academic_year }}
                  <span v-if="app.exam_code">• {{ app.exam_code }}</span>
                </p>
              </td>
              <td class="px-5 py-3.5">
                <p class="font-semibold text-[#252525]">{{ getApplicantName(app) }}</p>
                <p v-if="getApplicantKhmerName(app)" class="khmer-title text-[11.5px] text-[#6B7280]">
                  {{ getApplicantKhmerName(app) }}
                </p>
                <p class="text-[11.5px] text-[#6B7280]">{{ app.user?.email }}</p>
              </td>
              <td class="px-5 py-3.5">
                <p class="font-medium text-[#252525]">{{ app.major?.name || 'Unassigned' }}</p>
                <p class="text-[11.5px] text-[#6B7280]">
                  {{ app.degree_level || 'Bachelor' }} • {{ app.study_mode || 'Full-time' }}
                </p>
              </td>
              <td class="px-5 py-3.5">
                <p class="font-semibold text-[#252525]">Grade: {{ getBacIIGrade(app) }}</p>
                <p class="text-[11.5px] text-[#6B7280] max-w-[180px] truncate" :title="getHighSchool(app)">
                  {{ getHighSchool(app) }}
                </p>
              </td>
              <td class="px-5 py-3.5">
                <span
                  class="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize"
                  :class="paymentBadgeClass(app.payment_status)"
                >
                  {{ app.payment_status || 'pending' }}
                </span>
              </td>
              <td class="px-5 py-3.5">
                <span
                  class="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                  :class="statusBadgeClass(app.status)"
                >
                  {{ app.status_label }}
                </span>
              </td>
              <td class="px-5 py-3.5 text-right">
                <button
                  v-if="app.status === 'approved' || app.status === 'rejected'"
                  type="button"
                  class="px-3.5 py-1.5 rounded-xl border border-[#E2E4E9] bg-white text-[#555555] text-[12px] font-semibold hover:border-[#781D2B] hover:text-[#781D2B] transition-colors cursor-pointer"
                  @click="navigateTo(`/officer-application-detail?id=${app.id}`)"
                >
                  View
                </button>
                <button
                  v-else
                  type="button"
                  class="px-3.5 py-1.5 rounded-xl bg-[#781D2B] text-white text-[12px] font-semibold hover:bg-[#5E1621] transition-colors cursor-pointer"
                  @click="navigateTo(`/officer-application-detail?id=${app.id}`)"
                >
                  Review Dossier
                </button>
              </td>
            </tr>
            </tbody>
          </table>
        </div>
      </SkeletonReveal>

      <!-- Pagination -->
      <div
        v-if="meta.last_page > 1"
        class="px-6 py-4 border-t border-[#EBECEF] flex items-center justify-between text-[12.5px]"
      >
        <span class="text-[#6B7280]">
          Page {{ meta.current_page }} of {{ meta.last_page }}
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="meta.current_page <= 1"
            class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] font-semibold disabled:opacity-40 hover:bg-[#F5F6F8] cursor-pointer"
            @click="goToPage(meta.current_page - 1)"
          >
            Previous
          </button>
          <button
            type="button"
            :disabled="meta.current_page >= meta.last_page"
            class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] font-semibold disabled:opacity-40 hover:bg-[#F5F6F8] cursor-pointer"
            @click="goToPage(meta.current_page + 1)"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
