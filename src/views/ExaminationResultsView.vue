<script setup lang="ts">
import { reactive, ref } from 'vue'
import ExaminationScoreTableAndDecision from '../components/examination-results/ExaminationScoreTableAndDecision.vue'
import ResultSlipPreviewCard from '../components/examination-results/ResultSlipPreviewCard.vue'
import ResultsHeaderAndOverviewCard from '../components/examination-results/ResultsHeaderAndOverviewCard.vue'
import { createInitialExaminationResultsPageData } from '../data/examinationResultsPageData'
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
