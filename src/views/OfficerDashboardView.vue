<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import NumberPopIn from '../components/common/NumberPopIn.vue'
import SkeletonReveal from '../components/common/SkeletonReveal.vue'
import { navigateTo } from '../router'
import { ApiError } from '../services/api'
import {
  fetchOfficerDashboardApi,
  type OfficerDashboardData,
} from '../services/officerApplicationService'
import { assignedStaffFaculty } from '../stores/auth'
import { officerGlobalSearchQuery } from '../stores/officerPortal'

const academicYearFilter = ref('ALL')
const isLoading = ref(true)
const errorMessage = ref('')
const dashboardData = ref<OfficerDashboardData | null>(null)

async function loadDashboard(forceRefresh = false) {
  if (!dashboardData.value) {
    isLoading.value = true
  }
  errorMessage.value = ''
  try {
    const res = await fetchOfficerDashboardApi(
      academicYearFilter.value === 'ALL' ? undefined : academicYearFilter.value,
      forceRefresh,
    )
    dashboardData.value = res.data
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to load dashboard analytics from the server.'
  } finally {
    isLoading.value = false
  }
}

watch(academicYearFilter, () => {
  void loadDashboard()
})

onMounted(() => {
  void loadDashboard()
})

const appStats = computed(() => {
  const a = dashboardData.value?.applications
  return {
    total: a?.total ?? 0,
    submitted: a?.submitted ?? 0,
    underReview: a?.under_review ?? 0,
    needCorrection: a?.need_correction ?? 0,
    resubmitted: a?.resubmitted ?? 0,
    approved: a?.approved ?? 0,
    rejected: a?.rejected ?? 0,
    pendingReview: a?.pending_review ?? 0,
  }
})

const docStats = computed(() => {
  const d = dashboardData.value?.documents
  return {
    total: d?.total ?? 0,
    pending: d?.pending ?? 0,
    verified: d?.verified ?? 0,
    rejected: d?.rejected ?? 0,
    needsReplacement: d?.needs_replacement ?? 0,
  }
})

const approvalRate = computed(() => {
  if (appStats.value.total === 0) return 0
  return Math.round((appStats.value.approved / appStats.value.total) * 100)
})

const statusSegments = computed(() => {
  const total = appStats.value.total
  const raw = [
    { label: 'Approved', count: appStats.value.approved, color: '#166534' },
    { label: 'Submitted', count: appStats.value.submitted, color: '#781D2B' },
    { label: 'Resubmitted', count: appStats.value.resubmitted, color: '#2563EB' },
    { label: 'Under Review', count: appStats.value.underReview, color: '#B43E52' },
    { label: 'Need Correction', count: appStats.value.needCorrection, color: '#D97706' },
    { label: 'Rejected', count: appStats.value.rejected, color: '#991B1B' },
  ]
  const circumference = 2 * Math.PI * 52
  let offset = 0
  return raw.map((seg) => {
    const pct = total > 0 ? Math.round((seg.count / total) * 1000) / 10 : 0
    const arcLen = total > 0 ? (seg.count / total) * circumference : 0
    const dashOffset = -offset
    offset += arcLen
    return {
      ...seg,
      percentage: pct,
      dashArray: `${arcLen} ${circumference}`,
      dashOffset,
    }
  })
})

const monthlySubmissions = computed(() =>
  Array.isArray(dashboardData.value?.monthly_submissions)
    ? dashboardData.value.monthly_submissions
    : [],
)
const maxMonthlyCount = computed(() =>
  Math.max(1, ...monthlySubmissions.value.map((m) => m.count)),
)

const majorBreakdown = computed(() =>
  Array.isArray(dashboardData.value?.major_breakdown)
    ? dashboardData.value.major_breakdown
    : [],
)
const maxMajorCount = computed(() =>
  Math.max(1, ...majorBreakdown.value.map((m) => m.count)),
)

const recentActivities = computed(() =>
  Array.isArray(dashboardData.value?.recent_activities)
    ? dashboardData.value.recent_activities
    : [],
)

const filteredRecentApps = computed(() => {
  const apps = Array.isArray(dashboardData.value?.recent_applications)
    ? dashboardData.value.recent_applications
    : []
  const q = officerGlobalSearchQuery.value.trim().toLowerCase()
  if (!q) return apps
  return apps.filter(
    (a) =>
      a.reference_number.toLowerCase().includes(q) ||
      (a.applicant_name || '').toLowerCase().includes(q) ||
      (a.major?.name || '').toLowerCase().includes(q),
  )
})

const pendingTasks = computed(() => [
  {
    id: 'review',
    title: 'Applications awaiting initial review',
    count: appStats.value.pendingReview,
    priority: appStats.value.pendingReview > 0 ? 'High' : 'Clear',
    route: '/officer-applications',
  },
  {
    id: 'docs',
    title: 'Uploaded documents pending verification',
    count: docStats.value.pending,
    priority: docStats.value.pending > 0 ? 'High' : 'Clear',
    route: '/officer-applications',
  },
  {
    id: 'decisions',
    title: 'Under review applications ready for decision',
    count: appStats.value.underReview,
    priority: appStats.value.underReview > 0 ? 'Medium' : 'Clear',
    route: '/officer-decisions',
  },
  {
    id: 'tickets',
    title: 'Open student support tickets',
    count: dashboardData.value?.open_support_tickets ?? 0,
    priority: (dashboardData.value?.open_support_tickets ?? 0) > 0 ? 'Medium' : 'Clear',
    route: '/officer-support',
  },
])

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

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header Banner -->
    <section
      class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
    >
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          Admission Officer Workspace • {{ assignedStaffFaculty }}
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          Staff Operations Dashboard
        </h1>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <select
          v-model="academicYearFilter"
          aria-label="Filter by academic year"
          class="h-10 px-3.5 rounded-xl border border-[#E2E4E9] bg-[#F5F6F8] text-[13px] font-semibold text-[#252525] focus:bg-white focus:border-[#781D2B] focus:outline-none"
        >
          <option value="ALL">All Academic Years</option>
          <option value="2026-2027">2026-2027</option>
          <option value="2025-2026">2025-2026</option>
        </select>

        <button
          type="button"
          class="h-10 px-4 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold hover:bg-[#5E1621] transition-colors cursor-pointer"
          @click="navigateTo('/officer-applications')"
        >
          Open Applications Queue →
        </button>
      </div>
    </section>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px] flex items-center justify-between gap-3"
    >
      <span>{{ errorMessage }}</span>
      <button
        type="button"
        class="px-3 py-1 rounded-lg bg-white border border-[#FECACA] text-[12px] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
        @click="loadDashboard(true)"
      >
        Retry
      </button>
    </div>

    <!-- Dashboard Analytics with Skeleton Loader & Reveal -->
    <SkeletonReveal
      :loading="isLoading"
      content-class="space-y-6"
      skeleton-class="space-y-6"
      aria-label="Loading officer dashboard analytics"
    >
      <template #skeleton>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            v-for="i in 4"
            :key="i"
            class="h-28 bg-white rounded-2xl border border-[#E2E4E9] p-5 flex flex-col justify-between"
          >
            <span class="t-skel-bar h-3 w-28"></span>
            <span class="t-skel-bar h-8 w-20"></span>
          </div>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div
            v-for="i in 3"
            :key="`panel-${i}`"
            class="h-64 bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-4"
          >
            <span class="t-skel-bar h-4 w-40"></span>
            <div class="space-y-3 pt-2">
              <span class="t-skel-bar h-3 w-full"></span>
              <span class="t-skel-bar h-3 w-5/6"></span>
              <span class="t-skel-bar h-3 w-4/6"></span>
              <span class="t-skel-box h-24 w-full mt-4"></span>
            </div>
          </div>
        </div>
      </template>

      <!-- KPI Stat Cards -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
          <p class="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            Total Applications
          </p>
          <p class="text-[28px] font-bold text-[#781D2B] mt-2">
            <NumberPopIn :value="appStats.total" />
          </p>
        </div>

        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
          <p class="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            Pending Review
          </p>
          <p class="text-[28px] font-bold text-[#B45309] mt-2">
            <NumberPopIn :value="appStats.pendingReview + appStats.underReview" />
          </p>
        
        </div>

        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
          <p class="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            Pending Documents
          </p>
          <p class="text-[28px] font-bold text-[#C2410C] mt-2">
            <NumberPopIn :value="docStats.pending" />
          </p>
        
        </div>

        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-5">
          <p class="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            Approved Admissions
          </p>
          <p class="text-[28px] font-bold text-[#166534] mt-2">
            <NumberPopIn :value="appStats.approved" />
          </p>
        </div>
      </section>

      <!-- Analytics Row: Status Donut + 6-Month Submissions + Major Breakdown -->
      <section class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Live Status Distribution Donut -->
        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
          <h2 class="text-[15px] font-bold text-[#252525]">Status Distribution</h2>

          <div class="mt-5 flex items-center gap-5">
            <svg viewBox="0 0 140 140" class="w-32 h-32 shrink-0 -rotate-90">
              <circle
                cx="70"
                cy="70"
                r="52"
                fill="none"
                stroke="#F3F4F6"
                stroke-width="18"
              />
              <circle
                v-for="seg in statusSegments"
                :key="seg.label"
                cx="70"
                cy="70"
                r="52"
                fill="none"
                :stroke="seg.color"
                stroke-width="18"
                :stroke-dasharray="seg.dashArray"
                :stroke-dashoffset="seg.dashOffset"
              />
            </svg>

            <ul class="flex-1 space-y-2 text-[12px]">
              <li
                v-for="seg in statusSegments"
                :key="seg.label"
                class="flex items-center justify-between gap-2"
              >
                <span class="flex items-center gap-2 min-w-0">
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: seg.color }"
                  ></span>
                  <span class="text-[#374151] truncate">{{ seg.label }}</span>
                </span>
                <span class="font-bold text-[#252525]">
                  <NumberPopIn :value="seg.count" />
                  <span class="text-[#6B7280] font-normal"> (<NumberPopIn :value="`${seg.percentage}%`" />)</span>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <!-- 6-Month Submission Trend -->
        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
          <h2 class="text-[15px] font-bold text-[#252525]">6-Month Submission Volume</h2>

          <div class="mt-6 h-40 flex items-end justify-between gap-3">
            <div
              v-for="point in monthlySubmissions"
              :key="point.year_month"
              class="flex-1 flex flex-col items-center gap-2 h-full justify-end"
            >
              <span class="text-[11.5px] font-bold text-[#252525]">
                <NumberPopIn :value="point.count" />
              </span>
              <div class="w-full bg-[#F3F4F6] rounded-t-xl h-28 flex items-end overflow-hidden">
                <div
                  class="w-full bg-[#781D2B] rounded-t-xl transition-all duration-300"
                  :style="{ height: `${Math.max(6, Math.round((point.count / maxMonthlyCount) * 100))}%` }"
                ></div>
              </div>
              <span class="text-[11px] font-semibold text-[#6B7280]">{{ point.month }}</span>
            </div>
          </div>
        </div>

        <!-- Applications by Major -->
        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
          <h2 class="text-[15px] font-bold text-[#252525]">Applicants by Major</h2>
      
          <div v-if="majorBreakdown.length === 0" class="py-10 text-center text-[13px] text-[#6B7280]">
            No submitted applications yet.
          </div>

          <div v-else class="mt-4 space-y-3">
            <div v-for="item in majorBreakdown" :key="item.major_name">
              <div class="flex items-center justify-between text-[12.5px] mb-1">
                <span class="font-medium text-[#252525] truncate pr-2">{{ item.major_name }}</span>
                <span class="font-bold text-[#781D2B] shrink-0">
                  <NumberPopIn :value="item.count" />
                </span>
              </div>
              <div class="h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                <div
                  class="h-full bg-[#781D2B] rounded-full"
                  :style="{ width: `${Math.round((item.count / maxMajorCount) * 100)}%` }"
                ></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Action Queue & Recent Activity -->
      <section class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <!-- Pending Tasks -->
        <div class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
          <h2 class="text-[15px] font-bold text-[#252525]">Action Queue</h2>
        

          <div class="mt-4 space-y-2.5">
            <button
              v-for="task in pendingTasks"
              :key="task.id"
              type="button"
              class="w-full p-3.5 rounded-xl border border-[#E5E7EB] hover:border-[#781D2B] hover:bg-[#FDF7F8] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
              @click="navigateTo(task.route)"
            >
              <div class="min-w-0">
                <p class="text-[13px] font-semibold text-[#252525]">{{ task.title }}</p>
                <span
                  class="inline-block mt-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                  :class="
                    task.priority === 'High'
                      ? 'bg-[#FEF2F2] text-[#991B1B]'
                      : task.priority === 'Medium'
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#ECFDF5] text-[#166534]'
                  "
                >
                  {{ task.priority }}
                </span>
              </div>
              <span class="text-[20px] font-bold text-[#781D2B] shrink-0">
                <NumberPopIn :value="task.count" />
              </span>
            </button>
          </div>
        </div>

        <!-- Recent Applications Table -->
        <div class="lg:col-span-2 bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden">
          <div class="px-6 py-4 border-b border-[#EBECEF] flex items-center justify-between gap-3">
            <div>
              <h2 class="text-[15px] font-bold text-[#252525]">Recent Applications</h2>
         
            </div>
            <button
              type="button"
              class="text-[12.5px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
              @click="navigateTo('/officer-applications')"
            >
              View All →
            </button>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-[#FAFAFB] border-b border-[#EBECEF] text-[11px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                  <th class="px-5 py-3">Reference</th>
                  <th class="px-5 py-3">Applicant</th>
                  <th class="px-5 py-3">Major</th>
                  <th class="px-5 py-3">Status</th>
                  <th class="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#EBECEF] text-[13px]">
                <tr v-if="filteredRecentApps.length === 0">
                  <td colspan="5" class="px-5 py-8 text-center text-[#6B7280]">
                    No matching applications found.
                  </td>
                </tr>
                <tr
                  v-for="app in filteredRecentApps"
                  :key="app.id"
                  class="hover:bg-[#FAFAFB] transition-colors"
                >
                  <td class="px-5 py-3.5 font-mono text-[12px] font-semibold text-[#781D2B]">
                    {{ app.reference_number }}
                  </td>
                  <td class="px-5 py-3.5">
                    <p class="font-semibold text-[#252525]">{{ app.applicant_name || 'Applicant' }}</p>
                    <p class="text-[11.5px] text-[#6B7280]">{{ app.applicant_email }}</p>
                  </td>
                  <td class="px-5 py-3.5 text-[#374151]">
                    {{ app.major?.name || 'Unassigned' }}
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
                      class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] bg-white text-[#555555] text-[12px] font-semibold hover:border-[#781D2B] hover:text-[#781D2B] transition-colors cursor-pointer"
                      @click="navigateTo(`/officer-application-detail?id=${app.id}`)"
                    >
                      View
                    </button>
                    <button
                      v-else
                      type="button"
                      class="px-3 py-1.5 rounded-xl bg-[#781D2B] text-white text-[12px] font-semibold hover:bg-[#5E1621] transition-colors cursor-pointer"
                      @click="navigateTo(`/officer-application-detail?id=${app.id}`)"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Recent Activity Log -->
      <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6">
        <h2 class="text-[15px] font-bold text-[#252525]">Recent Review Activity</h2>
      

        <div v-if="recentActivities.length === 0" class="py-8 text-center text-[13px] text-[#6B7280]">
          No review activity recorded yet.
        </div>

        <ul v-else class="mt-4 divide-y divide-[#EBECEF]">
          <li
            v-for="act in recentActivities"
            :key="act.id"
            class="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[13px]"
          >
            <div>
              <span class="font-bold text-[#781D2B]">{{ act.activity }}</span>
              <span v-if="act.reference_number" class="ml-2 font-mono text-[11.5px] text-[#6B7280]">
                ({{ act.reference_number }})
              </span>
              <p class="text-[#374151] text-[12.5px] mt-0.5">{{ act.description }}</p>
            </div>
            <div class="text-left sm:text-right shrink-0">
              <p class="text-[12px] font-semibold text-[#252525]">{{ act.actor_name }}</p>
              <p class="text-[11px] text-[#6B7280]">{{ formatDateTime(act.created_at) }}</p>
            </div>
          </li>
        </ul>
      </section>
    </SkeletonReveal>
  </div>
</template>
