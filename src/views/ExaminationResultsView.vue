<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import ExaminationScoreTableAndDecision from '../components/examination-results/ExaminationScoreTableAndDecision.vue'
import ResultSlipPreviewCard from '../components/examination-results/ResultSlipPreviewCard.vue'
import ResultsHeaderAndOverviewCard from '../components/examination-results/ResultsHeaderAndOverviewCard.vue'
import { createInitialExaminationResultsPageData } from '../data/examinationResultsPageData'
import {
  fetchCurrentStudentApplicationApi,
  fetchStudentExaminationResultApi,
} from '../services/examinationService'
import type {
  AdmissionDecisionState,
  ExaminationResultsPageData,
  ExaminationResultsViewMode,
} from '../types/admissions'


const viewMode = ref<ExaminationResultsViewMode>('Accepted')
const inlineEditEnabled = ref(false)

const pageData = reactive<ExaminationResultsPageData>(
  createInitialExaminationResultsPageData('Accepted'),
)

function handleSelectMode(mode: ExaminationResultsViewMode) {
  viewMode.value = mode
  if (mode === 'Empty') {
    return
  }
  applyDecisionStatePreset(mode)
}

function applyDecisionStatePreset(state: AdmissionDecisionState) {
  viewMode.value = state
  const fresh = createInitialExaminationResultsPageData(state)
  pageData.overview.resultPublicationDate = fresh.overview.resultPublicationDate
  pageData.overview.overallResultStatus = fresh.overview.overallResultStatus
  pageData.scores = fresh.scores.map((s) => ({ ...s }))
  pageData.overallGradeLabel = fresh.overallGradeLabel
  pageData.decision.state = fresh.decision.state
  pageData.resultSlip.officialResultLabel = fresh.resultSlip.officialResultLabel
  pageData.resultSlip.publicationDate = fresh.resultSlip.publicationDate
}

onMounted(async () => {
  try {
    const appRes = await fetchCurrentStudentApplicationApi()
    const resultRes = await fetchStudentExaminationResultApi(appRes.data.id)
    const data = resultRes.data

    pageData.overview.applicationReferenceNumber = data.application_reference_number

    if (!data.results_available) {
      viewMode.value = 'Empty'
      return
    }

    const decisionState: AdmissionDecisionState =
      data.result_status === 'accepted'
        ? 'Accepted'
        : data.result_status === 'not_accepted'
          ? 'Not Accepted'
          : 'Pending'

    applyDecisionStatePreset(decisionState)

    if (data.examination_name) {
      pageData.overview.examinationName = data.examination_name
    }
    if (data.academic_year) {
      pageData.overview.academicYear = data.academic_year
    }
    if (data.published_at) {
      const formatted = new Date(data.published_at).toLocaleDateString()
      pageData.overview.resultPublicationDate = formatted
      pageData.resultSlip.publicationDate = formatted
    }
    pageData.overview.overallResultStatus = data.result_status_label
    pageData.resultSlip.officialResultLabel = data.result_status_label

    if (data.faculty?.name) {
      pageData.decision.selectedFaculty = data.faculty.name
    }
    if (data.major?.name) {
      pageData.decision.selectedMajor = data.major.name
    }

    if (data.scores.length > 0) {
      pageData.scores = data.scores.map((row, idx) => ({
        id: `subj-${idx + 1}`,
        subjectName: row.subject_name,
        subjectNameKhmer: row.subject_name_khmer || row.subject_name,
        obtainedScore: row.obtained_score,
        maximumScore: row.maximum_score,
        grade: row.grade || '—',
      }))
    }

    if (data.summary?.overall_grade && data.summary.percentage !== null) {
      pageData.overallGradeLabel = `Grade ${data.summary.overall_grade} (${data.summary.percentage}%)`
    }
  } catch {
    // Keep fallback sample results if no active application or backend offline
  }
})

</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 2, 3 & 7. Page Header + Result Overview Card + Empty State -->
        <ResultsHeaderAndOverviewCard
          :page-data="pageData"
          :view-mode="viewMode"
          :inline-edit-enabled="inlineEditEnabled"
          @select-mode="handleSelectMode"
          @toggle-inline-edit="inlineEditEnabled = !inlineEditEnabled"
        />

        <!-- 4, 5 & 6. Two-Column Desktop Layout when Results are Published / In Review -->
        <div
          v-if="viewMode !== 'Empty'"
          class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
        >
          <!-- Left / Main Column (8 columns): Examination Score Table + Admission Decision -->
          <div class="xl:col-span-8">
            <ExaminationScoreTableAndDecision
              :page-data="pageData"
              :inline-edit-enabled="inlineEditEnabled"
              @select-decision-state="applyDecisionStatePreset"
            />
          </div>

          <!-- Right Column (4 columns): Downloadable Result Slip Preview -->
          <div class="xl:col-span-4 xl:sticky xl:top-24">
            <ResultSlipPreviewCard
              :page-data="pageData"
              :inline-edit-enabled="inlineEditEnabled"
            />
          </div>
        </div>
          </main>
  </div>
</template>
