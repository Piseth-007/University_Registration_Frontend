<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import ModalTransition from '../components/common/ModalTransition.vue'
import SkeletonReveal from '../components/common/SkeletonReveal.vue'
import SlidingTabs from '../components/common/SlidingTabs.vue'
import { navigateTo } from '../router'
import { ApiError, isAbortError } from '../services/api'
import {
  decideApplicationApi,
  fetchAdminApplicationsApi,
  type AdminApplicationListResponse,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import { assignedStaffFaculty } from '../stores/auth'
import {
  officerGlobalSearchQuery,
  triggerOfficerHeaderRefresh,
} from '../stores/officerPortal'

const searchQuery = ref('')
const statusFilter = ref<'ALL' | 'under_review' | 'submitted' | 'approved' | 'rejected'>('ALL')
const currentPage = ref(1)

const isLoading = ref(true)
const errorMessage = ref('')
const toastMessage = ref('')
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
const meta = ref({ current_page: 1, last_page: 1, per_page: 12, total: 0 })

// Inline decision modal
const decisionTarget = ref<ApiAdminApplication | null>(null)
const decisionType = ref<'approved' | 'rejected'>('approved')
const decisionFeedback = ref('')
const isSubmitting = ref(false)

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
      search: combinedSearch || undefined,
      page: currentPage.value,
      per_page: 12,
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
      error instanceof ApiError ? error.message : 'Unable to load admission decisions.'
  } finally {
    isLoading.value = false
  }
}

watch(statusFilter, () => {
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
  void loadApplications()
})

function openDecisionModal(app: ApiAdminApplication, type: 'approved' | 'rejected') {
  decisionTarget.value = app
  decisionType.value = type
  decisionFeedback.value = app.officer_feedback || ''
}

async function confirmDecision() {
  if (!decisionTarget.value || isSubmitting.value) return
  if (decisionType.value === 'rejected' && !decisionFeedback.value.trim()) {
    errorMessage.value = 'Please provide a rejection reason before confirming.'
    return
  }
  isSubmitting.value = true
  errorMessage.value = ''
  try {
    const res = await decideApplicationApi(decisionTarget.value.id, {
      decision: decisionType.value,
      officer_feedback: decisionFeedback.value.trim() || undefined,
    })
    toastMessage.value =
      decisionType.value === 'approved'
        ? `Approved ${res.data.reference_number} (Exam Code: ${res.data.exam_code || 'Assigned'}).`
        : `Rejected ${res.data.reference_number}.`
    setTimeout(() => {
      toastMessage.value = ''
    }, 4500)
    decisionTarget.value = null
    await loadApplications(true)
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to save admission decision.'
  } finally {
    isSubmitting.value = false
  }
}

function getApplicantName(app: ApiAdminApplication): string {
  const p = app.personal_info as { full_name_english?: string } | null
  return p?.full_name_english || app.user?.name || 'Applicant'
}

function getBacIIGrade(app: ApiAdminApplication): string {
  const a = app.academic_background as { bacll_grade?: string } | null
  return a?.bacll_grade || '—'
}

function getHighSchool(app: ApiAdminApplication): string {
  const a = app.academic_background as { high_school_name_khmer?: string } | null
  return a?.high_school_name_khmer || '—'
}

function isFinalized(app: ApiAdminApplication): boolean {
  return app.status === 'approved' || app.status === 'rejected'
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
          Admission Decisions
        </h1>
      
      </div>
      <div v-if="toastMessage" class="px-4 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[13px] font-semibold">
        {{ toastMessage }}
      </div>
    </section>

    <!-- Filter Tabs & Search -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <SlidingTabs
        :model-value="statusFilter"
        indicator-class="bg-[#781D2B] rounded-lg shadow-2xs"
        class="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl border border-[#E2E4E9]"
        role="tablist"
        aria-label="Admission Decision Status Filters"
      >
        <button
          v-for="tab in [
            { id: 'ALL', label: `All (${summary.total})` },
            { id: 'under_review', label: `Under Review (${summary.under_review})` },
            { id: 'submitted', label: `Submitted (${summary.submitted})` },
            { id: 'approved', label: `Approved (${summary.approved})` },
            { id: 'rejected', label: `Rejected (${summary.rejected})` },
          ]"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="statusFilter === tab.id"
          :data-tab-active="statusFilter === tab.id ? 'true' : undefined"
          class="t-tab px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer"
          :class="
            statusFilter === tab.id
              ? 'text-white'
              : 'text-[#374151] hover:text-[#111827]'
          "
          @click="statusFilter = tab.id as typeof statusFilter"
        >
          {{ tab.label }}
        </button>
      </SlidingTabs>

      <input
        v-model="searchQuery"
        type="search"
        placeholder="Search applicant or reference..."
        class="h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] md:w-72 focus:bg-white focus:border-[#781D2B] focus:outline-none"
      />
    </section>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px]"
    >
      {{ errorMessage }}
    </div>

    <SkeletonReveal
      :loading="isLoading"
      aria-label="Loading admission decision candidates"
    >
      <template #skeleton>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <div
            v-for="i in 6"
            :key="i"
            class="bg-white rounded-2xl border border-[#E2E4E9] p-5 space-y-4"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="t-skel-bar h-3.5 w-28"></span>
              <span class="t-skel-bar h-5 w-20 rounded-full"></span>
            </div>
            <div class="space-y-2">
              <span class="t-skel-bar h-4 w-44"></span>
              <span class="t-skel-bar h-3 w-36"></span>
            </div>
            <div class="pt-3 border-t border-[#EBECEF] grid grid-cols-2 gap-3">
              <span class="t-skel-bar h-8 w-full"></span>
              <span class="t-skel-bar h-8 w-full"></span>
            </div>
            <div class="flex gap-2 pt-2">
              <span class="t-skel-box h-9 flex-1"></span>
              <span class="t-skel-box h-9 w-20"></span>
            </div>
          </div>
        </div>
      </template>

      <div v-if="applications.length === 0" class="bg-white rounded-2xl border border-[#E2E4E9] p-10 text-center text-[#6B7280] text-[13.5px]">
        No applications found in this category.
      </div>

      <!-- Decision Cards Grid -->
      <section v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      <article
        v-for="app in applications"
        :key="app.id"
        class="bg-white rounded-2xl border border-[#E2E4E9] p-5 flex flex-col justify-between gap-4"
      >
        <div>
          <div class="flex items-start justify-between gap-2">
            <span class="font-mono text-[12px] font-bold text-[#781D2B]">
              {{ app.reference_number }}
            </span>
            <span
              class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
              :class="statusBadgeClass(app.status)"
            >
              {{ app.status_label }}
            </span>
          </div>

          <h2 class="text-[16px] font-bold text-[#252525] mt-2">{{ getApplicantName(app) }}</h2>
          <p class="text-[12.5px] text-[#6B7280]">{{ app.major?.name || 'Unassigned Major' }}</p>

          <dl class="mt-3 pt-3 border-t border-[#EBECEF] grid grid-cols-2 gap-2 text-[12px]">
            <div>
              <dt class="text-[#6B7280]">BacII Grade</dt>
              <dd class="font-bold text-[#252525]">{{ getBacIIGrade(app) }}</dd>
            </div>
            <div>
              <dt class="text-[#6B7280]">Payment</dt>
              <dd class="font-semibold text-[#252525] capitalize">
                {{ app.payment_status || 'pending' }}
                <span v-if="app.payment_amount != null">
                  (${{ Number(app.payment_amount).toFixed(2) }})
                </span>
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-[#6B7280]">High School</dt>
              <dd class="khmer-title font-medium text-[#252525] truncate">{{ getHighSchool(app) }}</dd>
            </div>
            <div v-if="app.exam_code" class="col-span-2">
              <dt class="text-[#6B7280]">Exam Code</dt>
              <dd class="font-mono font-bold text-[#166534]">{{ app.exam_code }}</dd>
            </div>
          </dl>
        </div>

        <div class="pt-3 border-t border-[#EBECEF] flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="flex-1 py-2 px-3 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B] cursor-pointer"
            @click="navigateTo(`/officer-application-detail?id=${app.id}`)"
          >
            Inspect Dossier
          </button>

          <template v-if="!isFinalized(app)">
            <button
              type="button"
              class="py-2 px-3 rounded-xl bg-[#166534] text-white text-[12px] font-semibold hover:bg-[#14532D] cursor-pointer"
              @click="openDecisionModal(app, 'approved')"
            >
              Approve
            </button>
            <button
              type="button"
              class="py-2 px-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
              @click="openDecisionModal(app, 'rejected')"
            >
              Reject
            </button>
          </template>
        </div>
      </article>
      </section>
    </SkeletonReveal>

    <!-- Pagination -->
    <div
      v-if="meta.last_page > 1"
      class="flex items-center justify-between bg-white rounded-2xl border border-[#E2E4E9] px-5 py-3.5 text-[12.5px]"
    >
      <span class="text-[#6B7280]">Page {{ meta.current_page }} of {{ meta.last_page }}</span>
      <div class="flex gap-2">
        <button
          type="button"
          :disabled="meta.current_page <= 1"
          class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] font-semibold disabled:opacity-40 cursor-pointer"
          @click="currentPage--; loadApplications()"
        >
          Previous
        </button>
        <button
          type="button"
          :disabled="meta.current_page >= meta.last_page"
          class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] font-semibold disabled:opacity-40 cursor-pointer"
          @click="currentPage++; loadApplications()"
        >
          Next
        </button>
      </div>
    </div>

    <!-- Decision Confirmation Modal -->
    <ModalTransition>
      <div
        v-if="decisionTarget"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        @click.self="decisionTarget = null"
      >
        <div class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-xl w-full max-w-md p-6 space-y-4">
          <h3 class="text-[17px] font-bold text-[#252525]">
            {{ decisionType === 'approved' ? 'Confirm Admission Approval' : 'Confirm Application Rejection' }}
          </h3>
          <p class="text-[13px] text-[#6B7280]">
            Applicant: <strong class="text-[#252525]">{{ getApplicantName(decisionTarget) }}</strong>
            ({{ decisionTarget.reference_number }})
          </p>

          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1.5">
              Official Feedback {{ decisionType === 'rejected' ? '(Required)' : '(Optional)' }}
            </label>
            <textarea
              v-model="decisionFeedback"
              rows="3"
              placeholder="Enter official decision note..."
              class="w-full p-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            ></textarea>
          </div>

          <div class="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              class="px-4 py-2 rounded-xl border border-[#E2E4E9] text-[13px] font-semibold text-[#555555] hover:bg-[#F5F6F8] cursor-pointer"
              @click="decisionTarget = null"
            >
              Cancel
            </button>
            <button
              type="button"
              :disabled="isSubmitting"
              class="px-4 py-2 rounded-xl text-white text-[13px] font-semibold disabled:opacity-50 cursor-pointer"
              :class="decisionType === 'approved' ? 'bg-[#166534] hover:bg-[#14532D]' : 'bg-[#991B1B] hover:bg-[#7F1D1D]'"
              @click="confirmDecision"
            >
              {{ isSubmitting ? 'Saving…' : decisionType === 'approved' ? 'Approve Admission' : 'Reject Application' }}
            </button>
          </div>
        </div>
      </div>
    </ModalTransition>
  </div>
</template>
