<script setup lang="ts">
import { reactive, ref } from 'vue'
import ExaminationAdmissionCardPreview from '../components/examination/ExaminationAdmissionCardPreview.vue'
import ExaminationHeaderAndStatusCard from '../components/examination/ExaminationHeaderAndStatusCard.vue'
import ExaminationScheduleAndInstructions from '../components/examination/ExaminationScheduleAndInstructions.vue'
import { createInitialExaminationPageData } from '../data/examinationPageData'
import type {
  ExaminationPageData,
  ExaminationPageState,
} from '../types/admissions'


const activeState = ref<ExaminationPageState>('Scheduled')
const inlineEditEnabled = ref(false)

const pageData = reactive<ExaminationPageData>(createInitialExaminationPageData('Scheduled'))

function handleSelectState(state: ExaminationPageState) {
  activeState.value = state
  const fresh = createInitialExaminationPageData(state)
  pageData.statusCard.eligibility = fresh.statusCard.eligibility
  pageData.statusCard.status = fresh.statusCard.status
  pageData.statusCard.examinationDate = fresh.statusCard.examinationDate
  pageData.statusCard.examinationSession = fresh.statusCard.examinationSession
  pageData.statusCard.examinationCenter = fresh.statusCard.examinationCenter
}

</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 2 & 3. Page Header + Examination Status Card + State Switcher -->
        <ExaminationHeaderAndStatusCard
          :page-data="pageData"
          :active-state="activeState"
          :inline-edit-enabled="inlineEditEnabled"
          @select-state="handleSelectState"
          @toggle-inline-edit="inlineEditEnabled = !inlineEditEnabled"
        />

        <!-- 4, 5 & 6. Two-Column Desktop Layout: Schedule & Instructions (8 cols) + Admission Card Preview (4 cols) -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Left / Main Column (8 columns): Examination Schedule (or Empty State) + Instructions -->
          <div class="xl:col-span-8">
            <ExaminationScheduleAndInstructions
              :page-data="pageData"
              :active-state="activeState"
              :inline-edit-enabled="inlineEditEnabled"
              @select-state="handleSelectState"
            />
          </div>

          <!-- Right Column (4 columns): Examination Admission Card Preview -->
          <div class="xl:col-span-4 xl:sticky xl:top-24">
            <ExaminationAdmissionCardPreview
              :page-data="pageData"
              :active-state="activeState"
              :inline-edit-enabled="inlineEditEnabled"
            />
          </div>
        </div>
          </main>
  </div>
</template>
