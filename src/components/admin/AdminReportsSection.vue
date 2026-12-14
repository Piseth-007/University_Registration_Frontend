<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import NumberPopIn from '../common/NumberPopIn.vue'
import PageSideBySide from '../common/PageSideBySide.vue'
import SlidingTabs from '../common/SlidingTabs.vue'
import { navigateTo } from '../../router'
import { ApiError } from '../../services/api'
import { fetchAdminReportsApi, type ApiUniversityReport } from '../../services/adminPanelService'
import type { ApiFaculty, ApiMajor } from '../../services/programService'
import type { OfficerManagedApplicationRecord } from '../../types/admissions'

const props = defineProps<{
  faculties: ApiFaculty[]
  majors: ApiMajor[]
  allApplications: OfficerManagedApplicationRecord[]
  isLoadingCatalog: boolean
  catalogError: string
  globalSearchQuery: string
}>()

const emit = defineEmits<{
  (e: 'refresh-catalog'): void
}>()

const report = ref<ApiUniversityReport | null>(null)
const isLoadingReport = ref(false)
const reportError = ref('')
const selectedAcademicYear = ref('ALL')

const academicYearOptions = computed(() => {
  const set = new Set<string>(['2026-2027', '2025-2026'])
  for (const app of props.allApplications) {
    if (app.academicYear) set.add(app.academicYear)
  }
  return ['ALL', ...Array.from(set).sort().reverse()]
})

async function loadReport() {
  isLoadingReport.value = true
  reportError.value = ''
  try {
    const res = await fetchAdminReportsApi(selectedAcademicYear.value)
    report.value = res.data
  } catch (error) {
    reportError.value =
      error instanceof ApiError ? error.message : 'Unable to load university reports.'
  } finally {
    isLoadingReport.value = false
  }
}

// --- KPI Stats (Prefer live /admin/reports overview, fallback to allApplications) ---
const universityStats = computed(() => {
  if (report.value) {
    const ov = report.value.overview
    return {
      total: ov.total_applications,
      pending: ov.submitted + ov.under_review + ov.resubmitted,
      correction: ov.need_correction,
      approved: ov.approved,
      rejected: ov.rejected,
      approvalRate: ov.approval_rate,
      totalStaff: ov.total_staff,
      totalStudents: ov.total_students,
      totalFaculties: ov.total_faculties,
      totalMajors: ov.total_majors,
    }
  }
  const list = props.allApplications
  const total = list.length
  const pending = list.filter(
    (a) => a.status === 'Submitted' || a.status === 'Under Review',
  ).length
  const correction = list.filter((a) => a.status === 'Need Correction').length
  const approved = list.filter((a) => a.status === 'Approved').length
  const rejected = list.filter((a) => a.status === 'Rejected').length
  const decided = approved + rejected
  const approvalRate = decided > 0 ? Math.round((approved / decided) * 1000) / 10 : 0
  return {
    total,
    pending,
    correction,
    approved,
    rejected,
    approvalRate,
    totalStaff: 0,
    totalStudents: 0,
    totalFaculties: props.faculties.length,
    totalMajors: props.majors.length,
  }
})

const adminDonutSegments = computed(() => {
  const total = Math.max(1, universityStats.value.total)
  const raw = [
    { label: 'Approved', count: universityStats.value.approved, color: '#166534' },
    { label: 'Pending Review', count: universityStats.value.pending, color: '#781D2B' },
    { label: 'Need Correction', count: universityStats.value.correction, color: '#D97706' },
    { label: 'Rejected', count: universityStats.value.rejected, color: '#991B1B' },
  ]
  let offset = 0
  return raw.map((seg) => {
    const pct = Math.round((seg.count / total) * 1000) / 10
    const currentOffset = offset
    offset += pct
    return {
      ...seg,
      pct,
      dashArray: `${pct} ${Math.max(0, 100 - pct)}`,
      dashOffset: -currentOffset,
    }
  })
})

const facultyDistribution = computed(() => {
  if (report.value && report.value.by_faculty.length > 0) {
    const items = [...report.value.by_faculty]
      .map((f) => ({
        faculty: f.faculty_name,
        shortName: f.short_name || f.faculty_name.replace(/^Faculty of\s+/i, ''),
        total: f.total,
        approved: f.approved,
        pending: f.pending_review,
        correction: f.need_correction,
        rejected: f.rejected,
      }))
      .sort((a, b) => b.total - a.total || a.faculty.localeCompare(b.faculty))
    const max = Math.max(1, ...items.map((i) => i.total))
    return items.map((i) => ({ ...i, max }))
  }

  const map = new Map<
    string,
    {
      shortName: string
      total: number
      approved: number
      pending: number
      correction: number
      rejected: number
    }
  >()
  for (const fac of props.faculties) {
    map.set(fac.name, {
      shortName: fac.short_name || fac.name.replace(/^Faculty of\s+/i, ''),
      total: 0,
      approved: 0,
      pending: 0,
      correction: 0,
      rejected: 0,
    })
  }
  for (const app of props.allApplications) {
    const entry = map.get(app.faculty) ?? {
      shortName: app.faculty.replace(/^Faculty of\s+/i, ''),
      total: 0,
      approved: 0,
      pending: 0,
      correction: 0,
      rejected: 0,
    }
    entry.total++
    if (app.status === 'Approved') entry.approved++
    else if (app.status === 'Need Correction') entry.correction++
    else if (app.status === 'Rejected') entry.rejected++
    else entry.pending++
    map.set(app.faculty, entry)
  }
  const items = Array.from(map.entries())
    .map(([faculty, counts]) => ({ faculty, ...counts }))
    .sort((a, b) => b.total - a.total || a.faculty.localeCompare(b.faculty))
  const max = Math.max(1, ...items.map((i) => i.total))
  return items.map((i) => ({ ...i, max }))
})

// Dynamic last-6-months submission trend computed from live applications
const universityMonthlyTrend = computed(() => {
  const now = new Date()
  const buckets: Array<{ key: string; month: string; total: number }> = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const month = d.toLocaleString(undefined, { month: 'short' })
    buckets.push({ key, month, total: 0 })
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]))
  for (const app of props.allApplications) {
    if (!app.submissionSortKey) continue
    const d = new Date(app.submissionSortKey)
    if (Number.isNaN(d.getTime())) continue
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const bucket = byKey.get(key)
    if (bucket) bucket.total++
  }
  return buckets
})

const monthlyChartPoints = computed(() => {
  const maxVal = Math.max(1, ...universityMonthlyTrend.value.map((m) => m.total))
  return universityMonthlyTrend.value.map((item, index) => {
    const x = 24 + index * 54
    const y = 128 - Math.round((item.total / maxVal) * 96)
    return { ...item, x, y }
  })
})

const monthlyPolyline = computed(() =>
  monthlyChartPoints.value.map((p) => `${p.x},${p.y}`).join(' '),
)

const monthlyAreaPath = computed(() => {
  const pts = monthlyChartPoints.value
  if (pts.length === 0) return ''
  const first = pts[0]!
  const last = pts[pts.length - 1]!
  const line = pts.map((p) => `L ${p.x} ${p.y}`).join(' ')
  return `M ${first.x} 132 ${line} L ${last.x} 132 Z`
})

// --- Live Faculties & Majors Directory ---
const dashboardFacultyFilter = ref<number | 'ALL'>('ALL')
const facultyTabDirection = ref<'forward' | 'backward'>('forward')

watch(dashboardFacultyFilter, (next, prev) => {
  if (next === 'ALL') {
    facultyTabDirection.value = 'backward'
    return
  }
  if (prev === 'ALL') {
    facultyTabDirection.value = 'forward'
    return
  }
  const prevIdx = props.faculties.findIndex((f) => f.id === prev)
  const nextIdx = props.faculties.findIndex((f) => f.id === next)
  facultyTabDirection.value = nextIdx < prevIdx ? 'backward' : 'forward'
})
const dashboardCatalogSearch = ref('')

const majorsCountByFaculty = computed(() => {
  const counts = new Map<number, number>()
  for (const maj of props.majors) {
    counts.set(maj.faculty_id, (counts.get(maj.faculty_id) ?? 0) + 1)
  }
  return counts
})

const filteredDashboardMajors = computed(() => {
  const q = (dashboardCatalogSearch.value.trim() || props.globalSearchQuery.trim()).toLowerCase()
  return props.majors.filter((maj) => {
    const matchFac =
      dashboardFacultyFilter.value === 'ALL' || maj.faculty_id === dashboardFacultyFilter.value
    const matchQuery =
      !q ||
      maj.name.toLowerCase().includes(q) ||
      (maj.faculty?.name || '').toLowerCase().includes(q) ||
      maj.degree_level.toLowerCase().includes(q) ||
      (maj.study_modes ?? []).some((mode) => mode.toLowerCase().includes(q))
    return matchFac && matchQuery
  })
})

// --- Applications Table Filters ---
const adminAppFacultyFilter = ref('All Faculties')
const adminAppStatusFilter = ref('All Statuses')
const adminAppSearch = ref('')

const uniqueAppFaculties = computed(() => {
  const set = new Set<string>()
  for (const fac of props.faculties) set.add(fac.name)
  for (const app of props.allApplications) {
    if (app.faculty) set.add(app.faculty)
  }
  return ['All Faculties', ...Array.from(set).sort()]
})

const filteredAllApplications = computed(() => {
  const q = (adminAppSearch.value.trim() || props.globalSearchQuery.trim()).toLowerCase()
  return props.allApplications.filter((app) => {
    const matchYear =
      selectedAcademicYear.value === 'ALL' || app.academicYear === selectedAcademicYear.value
    const matchFac =
      adminAppFacultyFilter.value === 'All Faculties' ||
      app.faculty === adminAppFacultyFilter.value
    const matchStatus =
      adminAppStatusFilter.value === 'All Statuses' ||
      app.status === adminAppStatusFilter.value
    const matchQuery =
      !q ||
      app.applicationId.toLowerCase().includes(q) ||
      app.studentName.toLowerCase().includes(q) ||
      app.email.toLowerCase().includes(q) ||
      app.faculty.toLowerCase().includes(q) ||
      app.major.toLowerCase().includes(q)
    return matchYear && matchFac && matchStatus && matchQuery
  })
})

onMounted(() => {
  void loadReport()
})
</script>

<template>
  <section class="space-y-6">
    <!-- Page Header -->
    <div
      class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
    >
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          University Executive Analytics
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          University Overview &amp; Reports
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <select
          v-model="selectedAcademicYear"
          aria-label="Filter report by academic year"
          class="h-10 px-3.5 text-[13px] font-semibold text-[#252525] bg-[#F5F6F8] border border-[#E2E4E9] rounded-xl focus:bg-white focus:border-[#781D2B] focus:outline-none"
          @change="loadReport"
        >
          <option v-for="yr in academicYearOptions" :key="yr" :value="yr">
            {{ yr === 'ALL' ? 'All Academic Years' : `Academic Year ${yr}` }}
          </option>
        </select>
        <button
          type="button"
          :disabled="isLoadingReport"
          class="h-10 px-4 text-[13px] font-semibold text-white bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-50 rounded-xl transition-colors cursor-pointer shadow-xs"
          @click="loadReport"
        >
          {{ isLoadingReport ? 'Refreshing…' : 'Refresh Report' }}
        </button>
      </div>
    </div>

    <div
      v-if="reportError"
      class="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
    >
      {{ reportError }}
    </div>

    <!-- Whole-University KPI Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5">
        <span class="text-[11px] font-bold uppercase text-[#6B7280]">All Applications</span>
        <p class="text-[28px] font-bold text-[#781D2B] mt-1">
          <NumberPopIn :value="universityStats.total" />
        </p>
        <p class="text-[12px] text-[#555555] mt-1">
          Across <NumberPopIn :value="faculties.length || universityStats.totalFaculties" /> faculties
        </p>
      </div>
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5">
        <span class="text-[11px] font-bold uppercase text-[#6B7280]">Pending Review</span>
        <p class="text-[28px] font-bold text-[#B45309] mt-1">
          <NumberPopIn :value="universityStats.pending" />
        </p>
        <p class="text-[12px] text-[#555555] mt-1">Submitted &amp; Under Review</p>
      </div>
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5">
        <span class="text-[11px] font-bold uppercase text-[#6B7280]">Need Correction</span>
        <p class="text-[28px] font-bold text-[#D97706] mt-1">
          <NumberPopIn :value="universityStats.correction" />
        </p>
        <p class="text-[12px] text-[#555555] mt-1">Awaiting student re-upload</p>
      </div>
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5">
        <span class="text-[11px] font-bold uppercase text-[#6B7280]">Approved</span>
        <p class="text-[28px] font-bold text-[#166534] mt-1">
          <NumberPopIn :value="universityStats.approved" />
        </p>
        <p class="text-[12px] text-[#555555] mt-1">
          <NumberPopIn :value="`${universityStats.approvalRate}%`" stagger-mode="decimal" /> approval rate
        </p>
      </div>
      <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5">
        <span class="text-[11px] font-bold uppercase text-[#6B7280]">Faculties &amp; Majors</span>
        <p class="text-[28px] font-bold text-[#252525] mt-1">
          <NumberPopIn :value="faculties.length || universityStats.totalFaculties" /> /
          <NumberPopIn :value="majors.length || universityStats.totalMajors" />
        </p>
        <p class="text-[12px] text-[#555555] mt-1">
          <NumberPopIn :value="universityStats.totalStaff" /> staff • <NumberPopIn :value="universityStats.totalStudents" /> students
        </p>
      </div>
    </div>

    <!-- Entrance Examinations Summary Banner (from /admin/reports) -->
    <div
      v-if="report"
      class="bg-white border border-[#E2E4E9] rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
    >
      <div>
        <span class="text-[10.5px] font-bold uppercase text-[#6B7280]">Total Exams</span>
        <p class="text-[20px] font-bold text-[#252525] mt-0.5">
          <NumberPopIn :value="report.examinations.total_examinations" />
        </p>
      </div>
      <div>
        <span class="text-[10.5px] font-bold uppercase text-[#6B7280]">Published Exams</span>
        <p class="text-[20px] font-bold text-[#781D2B] mt-0.5">
          <NumberPopIn :value="report.examinations.published_examinations" />
        </p>
      </div>
      <div>
        <span class="text-[10.5px] font-bold uppercase text-[#6B7280]">Graded Candidates</span>
        <p class="text-[20px] font-bold text-[#252525] mt-0.5">
          <NumberPopIn :value="report.examinations.graded_candidates" />
        </p>
      </div>
      <div>
        <span class="text-[10.5px] font-bold uppercase text-[#6B7280]">Accepted</span>
        <p class="text-[20px] font-bold text-[#166534] mt-0.5">
          <NumberPopIn :value="report.examinations.accepted" />
        </p>
      </div>
      <div>
        <span class="text-[10.5px] font-bold uppercase text-[#6B7280]">Not Accepted</span>
        <p class="text-[20px] font-bold text-[#991B1B] mt-0.5">
          <NumberPopIn :value="report.examinations.not_accepted" />
        </p>
      </div>
      <div>
        <span class="text-[10.5px] font-bold uppercase text-[#6B7280]">Exam Acceptance Rate</span>
        <p class="text-[20px] font-bold text-[#781D2B] mt-0.5">
          <NumberPopIn :value="`${report.examinations.acceptance_rate}%`" stagger-mode="decimal" />
        </p>
      </div>
    </div>

    <!-- Whole-University Analytics Charts -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <!-- Chart 1: University-Wide Status Donut -->
      <article class="xl:col-span-4 bg-white border border-[#E2E4E9] rounded-2xl p-5 flex flex-col justify-between">
        <div class="pb-3 border-b border-[#EBECEF]">
          <span class="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#781D2B]">
            ALL FACULTIES COMBINED
          </span>
          <h2 class="text-[16px] font-bold text-[#252525] mt-0.5">
            University Status Mix
          </h2>
        </div>

        <div class="py-5 flex flex-col sm:flex-row xl:flex-col items-center gap-5">
          <div class="relative w-36 h-36 shrink-0">
            <svg viewBox="0 0 36 36" class="w-full h-full -rotate-90">
              <circle
                cx="18"
                cy="18"
                r="15.915"
                fill="transparent"
                stroke="#F3F4F6"
                stroke-width="4.2"
              />
              <circle
                v-for="seg in adminDonutSegments"
                :key="seg.label"
                cx="18"
                cy="18"
                r="15.915"
                fill="transparent"
                :stroke="seg.color"
                stroke-width="4.2"
                :stroke-dasharray="seg.dashArray"
                :stroke-dashoffset="seg.dashOffset"
              />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span class="text-[20px] font-bold text-[#252525] leading-none">
                <NumberPopIn :value="universityStats.total" />
              </span>
              <span class="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] mt-1">
                Total Apps
              </span>
            </div>
          </div>

          <ul class="w-full space-y-2 text-[12px]">
            <li
              v-for="seg in adminDonutSegments"
              :key="seg.label"
              class="flex items-center justify-between gap-2"
            >
              <span class="inline-flex items-center gap-2 text-[#252525] font-medium">
                <span
                  class="w-2.5 h-2.5 rounded-full shrink-0"
                  :style="{ backgroundColor: seg.color }"
                ></span>
                <span>{{ seg.label }}</span>
              </span>
              <span class="font-bold text-[#252525]">
                <NumberPopIn :value="seg.count" /> <span class="text-[#6B7280] font-normal">(<NumberPopIn :value="`${seg.pct}%`" />)</span>
              </span>
            </li>
          </ul>
        </div>
      </article>

      <!-- Chart 2: Stacked Faculty Comparison Chart -->
      <article class="xl:col-span-4 bg-white border border-[#E2E4E9] rounded-2xl p-5 flex flex-col justify-between">
        <div class="pb-3 border-b border-[#EBECEF]">
          <span class="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#781D2B]">
            CROSS-FACULTY COMPARISON
          </span>
          <h2 class="text-[16px] font-bold text-[#252525] mt-0.5">
            All Applications by Faculty
          </h2>
        </div>

        <ul class="py-4 space-y-3.5 flex-1">
          <li
            v-for="item in facultyDistribution"
            :key="item.faculty"
            class="space-y-1.5"
          >
            <div class="flex items-center justify-between text-[12px]">
              <span class="font-semibold text-[#252525] truncate pr-2">
                {{ item.shortName }}
              </span>
              <span class="font-bold text-[#781D2B] shrink-0">
                {{ item.total }} total
              </span>
            </div>
            <div class="w-full h-3 bg-[#F0F1F5] rounded-full overflow-hidden flex">
              <div
                v-if="item.approved > 0"
                class="h-full bg-[#166534]"
                :style="{ width: `${(item.approved / item.max) * 100}%` }"
                :title="`Approved: ${item.approved}`"
              ></div>
              <div
                v-if="item.pending > 0"
                class="h-full bg-[#781D2B]"
                :style="{ width: `${(item.pending / item.max) * 100}%` }"
                :title="`Pending: ${item.pending}`"
              ></div>
              <div
                v-if="item.correction > 0"
                class="h-full bg-[#D97706]"
                :style="{ width: `${(item.correction / item.max) * 100}%` }"
                :title="`Need Correction: ${item.correction}`"
              ></div>
              <div
                v-if="item.rejected > 0"
                class="h-full bg-[#991B1B]"
                :style="{ width: `${(item.rejected / item.max) * 100}%` }"
                :title="`Rejected: ${item.rejected}`"
              ></div>
            </div>
          </li>
        </ul>

        <div class="pt-3 border-t border-[#EBECEF] flex flex-wrap gap-3 text-[11px] text-[#555555]">
          <span class="inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#166534]"></span>Approved
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#781D2B]"></span>Pending
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#D97706]"></span>Correction
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#991B1B]"></span>Rejected
          </span>
        </div>
      </article>

      <!-- Chart 3: Dynamic Monthly Submissions Area Chart -->
      <article class="xl:col-span-4 bg-white border border-[#E2E4E9] rounded-2xl p-5 flex flex-col justify-between">
        <div class="pb-3 border-b border-[#EBECEF]">
          <span class="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#781D2B]">
            UNIVERSITY INTAKE VELOCITY (LAST 6 MONTHS)
          </span>
          <h2 class="text-[16px] font-bold text-[#252525] mt-0.5">
            Total Monthly Submissions
          </h2>
        </div>

        <div class="py-4">
          <svg viewBox="0 0 320 144" class="w-full h-36 overflow-visible">
            <defs>
              <linearGradient id="adminAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#781D2B" stop-opacity="0.22" />
                <stop offset="100%" stop-color="#781D2B" stop-opacity="0.01" />
              </linearGradient>
            </defs>
            <line x1="16" y1="32" x2="306" y2="32" stroke="#F0F1F5" stroke-width="1" />
            <line x1="16" y1="82" x2="306" y2="82" stroke="#F0F1F5" stroke-width="1" />
            <line x1="16" y1="132" x2="306" y2="132" stroke="#E5E7EB" stroke-width="1" />

            <path :d="monthlyAreaPath" fill="url(#adminAreaGrad)" />
            <polyline
              :points="monthlyPolyline"
              fill="none"
              stroke="#781D2B"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <circle
              v-for="pt in monthlyChartPoints"
              :key="pt.key"
              :cx="pt.x"
              :cy="pt.y"
              r="3.8"
              fill="#FFFFFF"
              stroke="#781D2B"
              stroke-width="2.2"
            />
          </svg>
        </div>

        <div class="grid grid-cols-6 gap-1.5 text-center">
          <div
            v-for="pt in universityMonthlyTrend"
            :key="pt.key"
            class="p-1.5 rounded-lg bg-[#FAFAFB] border border-[#EBECEF]"
          >
            <span class="block text-[10px] font-bold uppercase text-[#6B7280]">{{ pt.month }}</span>
            <span class="block text-[12px] font-bold text-[#781D2B]">{{ pt.total }}</span>
          </div>
        </div>
      </article>
    </div>
    <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-4">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 class="text-[16px] font-bold text-[#252525] mt-0.5">
            Faculties ({{ faculties.length }}) &amp; Majors ({{ filteredDashboardMajors.length }})
          </h2>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <input
            v-model="dashboardCatalogSearch"
            type="search"
            placeholder="Search major, degree, mode..."
            class="px-3 py-1.5 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl"
          />
          <button
            type="button"
            class="px-3 py-1.5 text-[12.5px] font-semibold text-[#781D2B] bg-[#FDF7F8] border border-[#EBCFD4] rounded-xl hover:bg-[#FCECEE] cursor-pointer"
            @click="emit('refresh-catalog')"
          >
            {{ isLoadingCatalog ? 'Refreshing...' : 'Refresh' }}
          </button>
          <button
            type="button"
            class="px-3 py-1.5 text-[12.5px] font-semibold text-white bg-[#781D2B] hover:bg-[#5E1520] rounded-xl cursor-pointer"
            @click="navigateTo('/admin/programs')"
          >
            Manage Catalog →
          </button>
        </div>
      </div>

      <div
        v-if="catalogError"
        class="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
      >
        {{ catalogError }}
      </div>

      <div v-if="isLoadingCatalog && faculties.length === 0" class="py-6 text-center text-[13px] text-[#6B7280]">
        Loading faculties and majors from API...
      </div>

      <template v-else>
        <SlidingTabs
          :model-value="dashboardFacultyFilter"
          indicator-class="bg-[#781D2B] rounded-xl shadow-2xs"
          class="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F5F6F8] border border-[#E2E4E9] rounded-2xl"
          role="tablist"
          aria-label="Filter majors by faculty"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="dashboardFacultyFilter === 'ALL'"
            :data-tab-active="dashboardFacultyFilter === 'ALL' ? 'true' : undefined"
            class="t-tab px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer"
            :class="
              dashboardFacultyFilter === 'ALL'
                ? 'text-white'
                : 'text-[#252525] hover:text-[#781D2B]'
            "
            @click="dashboardFacultyFilter = 'ALL'"
          >
            All Faculties (<NumberPopIn :value="faculties.length" />)
          </button>
          <button
            v-for="fac in faculties"
            :key="fac.id"
            type="button"
            role="tab"
            :aria-selected="dashboardFacultyFilter === fac.id"
            :data-tab-active="dashboardFacultyFilter === fac.id ? 'true' : undefined"
            class="t-tab px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
            :class="
              dashboardFacultyFilter === fac.id
                ? 'text-white'
                : 'text-[#252525] hover:text-[#781D2B]'
            "
            @click="dashboardFacultyFilter = fac.id"
          >
            <span>{{ fac.short_name || fac.name }}</span>
            <span
              class="px-1.5 py-0.25 rounded-full text-[10.5px] transition-colors"
              :class="
                dashboardFacultyFilter === fac.id
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-[#555555] border border-[#E2E4E9]'
              "
            >
              <NumberPopIn :value="majorsCountByFaculty.get(fac.id) ?? fac.majors_count ?? 0" />
            </span>
          </button>
        </SlidingTabs>

        <PageSideBySide :direction="facultyTabDirection">
          <div :key="String(dashboardFacultyFilter)">
            <div v-if="filteredDashboardMajors.length === 0" class="py-5 text-center text-[13px] text-[#6B7280]">
              No majors found for the selected faculty or search query.
            </div>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-left text-[13px]">
                <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase">
                  <tr>
                    <th class="px-4 py-2.5">Major</th>
                    <th class="px-4 py-2.5">Faculty</th>
                    <th class="px-4 py-2.5">Degree Level</th>
                    <th class="px-4 py-2.5">Study Modes</th>
                    <th class="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#EBECEF]">
                  <tr v-for="maj in filteredDashboardMajors" :key="maj.id">
                    <td class="px-4 py-3 font-semibold text-[#252525]">{{ maj.name }}</td>
                    <td class="px-4 py-3 text-[#555555]">{{ maj.faculty?.name || '—' }}</td>
                    <td class="px-4 py-3 text-[#555555]">{{ maj.degree_level }}</td>
                    <td class="px-4 py-3 text-[#555555]">
                      {{ (maj.study_modes ?? []).join(', ') || '—' }}
                    </td>
                    <td class="px-4 py-3">
                      <span
                        class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        :class="
                          maj.is_active
                            ? 'bg-[#F0FDF4] text-[#166534]'
                            : 'bg-[#F3F4F6] text-[#6B7280]'
                        "
                      >
                        {{ maj.is_active ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </PageSideBySide>
      </template>
    </div>

    <!-- Complete University Applications Table -->
    <div class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-4">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 class="text-[16px] font-bold">
            All University Applications ({{ filteredAllApplications.length }})
          </h2>
          <p class="text-[12.5px] text-[#6B7280]">
            Full oversight across every faculty, major, and review status.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <input
            v-model="adminAppSearch"
            type="search"
            placeholder="Search ID, student, major..."
            class="px-3 py-1.5 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl"
          />
          <select
            v-model="adminAppFacultyFilter"
            class="px-3 py-1.5 text-[12.5px] bg-white border border-[#D1D5DB] rounded-xl"
          >
            <option v-for="fac in uniqueAppFaculties" :key="fac" :value="fac">
              {{ fac }}
            </option>
          </select>
          <select
            v-model="adminAppStatusFilter"
            class="px-3 py-1.5 text-[12.5px] bg-white border border-[#D1D5DB] rounded-xl"
          >
            <option value="All Statuses">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="Need Correction">Need Correction</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      <div v-if="filteredAllApplications.length === 0" class="py-6 text-center text-[13px] text-[#6B7280]">
        No applications match the selected filters.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-[13px]">
          <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase">
            <tr>
              <th class="px-4 py-2.5">Application ID</th>
              <th class="px-4 py-2.5">Student</th>
              <th class="px-4 py-2.5">Faculty</th>
              <th class="px-4 py-2.5">Major</th>
              <th class="px-4 py-2.5">Submitted</th>
              <th class="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#EBECEF]">
            <tr v-for="app in filteredAllApplications" :key="app.applicationId">
              <td class="px-4 py-3 font-mono text-[12px] font-semibold text-[#781D2B]">
                {{ app.applicationId }}
              </td>
              <td class="px-4 py-3">
                <p class="font-semibold text-[#252525]">{{ app.studentName }}</p>
                <p class="text-[12px] text-[#6B7280]">{{ app.email }}</p>
              </td>
              <td class="px-4 py-3 font-medium">{{ app.faculty }}</td>
              <td class="px-4 py-3 text-[#555555]">{{ app.major }}</td>
              <td class="px-4 py-3 text-[#6B7280] whitespace-nowrap">{{ app.submissionDate }}</td>
              <td class="px-4 py-3">
                <span
                  class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  :class="
                    app.status === 'Approved'
                      ? 'bg-[#F0FDF4] text-[#166534]'
                      : app.status === 'Rejected'
                        ? 'bg-[#FEF2F2] text-[#B91C1C]'
                        : app.status === 'Need Correction'
                          ? 'bg-[#FFFBEB] text-[#B45309]'
                          : 'bg-[#FDF2F4] text-[#781D2B]'
                  "
                >
                  {{ app.status }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
