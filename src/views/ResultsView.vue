<script setup lang="ts">
import { computed, ref } from 'vue'
import { examSchedules } from '../data/admissionsData'
import { filterExamSchedule, formatCandidateId } from '../utils/helpers'
import { navigateTo } from '../router'
import {
  fetchPublicResultsApi,
  type ApiPublicExamResult,
} from '../services/examinationService'

const candidateQuery = ref('')
const scheduleFilter = ref('')
const lookupSubmitted = ref(false)
const lookupLoading = ref(false)
const lookupError = ref<string | null>(null)
const lookupResults = ref<ApiPublicExamResult[]>([])

const filteredSchedules = computed(() =>
  filterExamSchedule(examSchedules, scheduleFilter.value),
)

async function handleLookup() {
  candidateQuery.value = formatCandidateId(candidateQuery.value)
  lookupSubmitted.value = Boolean(candidateQuery.value)
  lookupError.value = null
  lookupResults.value = []

  if (!candidateQuery.value) return

  lookupLoading.value = true
  try {
    const res = await fetchPublicResultsApi({
      reference_number: candidateQuery.value,
      per_page: 20,
    })
    lookupResults.value = res.data
  } catch (error) {
    lookupError.value =
      error instanceof Error ? error.message : 'Unable to query official results registry.'
  } finally {
    lookupLoading.value = false
  }
}
</script>

<template>
  <main class="py-16 bg-warm">
    <div class="container-layout">
      <div class="mb-4.5">
        <a
          href="/"
          class="text-[12.5px] font-semibold text-crimson hover:underline"
          @click.prevent="navigateTo('/')"
        >
          ← Back to Admissions Home
        </a>
      </div>

      <span class="eyebrow">RESULTS PORTAL</span>
      <h1 class="section-title">Examination &amp; Admission Results</h1>
      <p class="text-[13.5px] text-ink-secondary mt-2 mb-7">
        Check your entrance examination result by Candidate ID or browse the upcoming exam schedule.
      </p>

      <div class="bg-white border border-border-warm p-7 rounded-[2px] mb-6">
        <form class="flex flex-col sm:flex-row gap-3 max-w-[560px]" @submit.prevent="handleLookup">
          <input
            v-model="candidateQuery"
            type="text"
            class="flex-1 px-3.5 py-2.5 border border-border-warm rounded-[2px] text-[13.5px]"
            placeholder="Enter Candidate ID (e.g. RUPP-2026-0142)"
          />
          <button type="submit" class="btn-primary">
            <span>Search Result</span>
            <span class="text-[14px] leading-none" aria-hidden="true">→</span>
          </button>
        </form>
        <p v-if="lookupLoading" class="mt-3.5 text-[13px] text-ink-secondary">
          Searching official results registry for
          <strong class="text-ink">{{ candidateQuery }}</strong>...
        </p>
        <p v-else-if="lookupError" class="mt-3.5 text-[13px] text-[#991B1B]">
          {{ lookupError }}
        </p>
        <div v-else-if="lookupSubmitted && lookupResults.length > 0" class="mt-4 overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr>
                <th class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3 py-2 border-b border-border-warm">
                  REFERENCE
                </th>
                <th class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3 py-2 border-b border-border-warm">
                  APPLICANT
                </th>
                <th class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3 py-2 border-b border-border-warm">
                  FACULTY / MAJOR
                </th>
                <th class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3 py-2 border-b border-border-warm">
                  SCORE / GRADE
                </th>
                <th class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3 py-2 border-b border-border-warm">
                  RESULT
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in lookupResults" :key="item.id">
                <td class="text-[13px] font-semibold text-ink px-3 py-2.5 border-b border-border-warm">
                  {{ item.reference_number }}
                </td>
                <td class="text-[13px] text-ink px-3 py-2.5 border-b border-border-warm">
                  {{ item.applicant_name || '—' }}
                </td>
                <td class="text-[12.5px] text-ink-secondary px-3 py-2.5 border-b border-border-warm">
                  {{ item.faculty?.name || '—' }}
                  <span v-if="item.major?.name"> • {{ item.major.name }}</span>
                </td>
                <td class="text-[13px] text-ink px-3 py-2.5 border-b border-border-warm">
                  <span v-if="item.percentage !== null">{{ item.percentage }}%</span>
                  <span v-if="item.overall_grade" class="font-semibold"> ({{ item.overall_grade }})</span>
                </td>
                <td class="text-[12.5px] font-semibold px-3 py-2.5 border-b border-border-warm">
                  <span
                    :class="
                      item.result_status === 'accepted'
                        ? 'text-[#166534]'
                        : item.result_status === 'not_accepted'
                          ? 'text-[#991B1B]'
                          : 'text-[#92400E]'
                    "
                  >
                    {{ item.result_status_label }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else-if="lookupSubmitted" class="mt-3.5 text-[13px] text-ink-secondary">
          No published examination results found for Candidate ID:
          <strong class="text-ink">{{ candidateQuery }}</strong>. Results are published following the examination dates below.
        </p>
      </div>

      <div class="bg-white border border-border-warm p-7 rounded-[2px]">
        <div
          class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4.5"
        >
          <h2 class="font-serif text-[20px] font-semibold text-ink">
            2026–2027 Entrance Examination Schedule
          </h2>
          <input
            v-model="scheduleFilter"
            type="search"
            class="px-3 py-2 border border-border-warm rounded-[2px] text-[12.5px]"
            placeholder="Filter by faculty..."
          />
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr>
                <th
                  class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3.5 py-2.75 border-b border-border-warm"
                >
                  FACULTY / TRACK
                </th>
                <th
                  class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3.5 py-2.75 border-b border-border-warm"
                >
                  EXAM DATE
                </th>
                <th
                  class="bg-warm text-[10px] font-bold tracking-[0.08em] text-ink-muted px-3.5 py-2.75 border-b border-border-warm"
                >
                  STATUS
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in filteredSchedules" :key="row.id">
                <td
                  class="text-[13px] font-semibold text-ink p-3.5 border-b border-border-warm"
                >
                  {{ row.faculty }}
                </td>
                <td
                  class="text-[13px] text-ink-secondary p-3.5 border-b border-border-warm"
                >
                  {{ row.date }}
                </td>
                <td
                  class="text-[13px] text-ink-secondary p-3.5 border-b border-border-warm"
                >
                  {{ row.status }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </main>
</template>
