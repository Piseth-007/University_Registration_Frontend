<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import ExaminationAdmissionCardPreview from '../components/examination/ExaminationAdmissionCardPreview.vue'
import ExaminationHeaderAndStatusCard from '../components/examination/ExaminationHeaderAndStatusCard.vue'
import ExaminationScheduleAndInstructions from '../components/examination/ExaminationScheduleAndInstructions.vue'
import { createInitialExaminationPageData } from '../data/examinationPageData'
import {
  fetchCurrentStudentApplicationApi,
  fetchStudentExaminationApi,
} from '../services/examinationService'
import type {
  ExaminationPageData,
  ExaminationPageState,
} from '../types/admissions'


const activeState = ref<ExaminationPageState>('Not Yet Scheduled')
const inlineEditEnabled = ref(false)

const pageData = reactive<ExaminationPageData>(
  createInitialExaminationPageData('Not Yet Scheduled'),
)

function handleSelectState(state: ExaminationPageState) {
  activeState.value = state
  const fresh = createInitialExaminationPageData(state)
  pageData.statusCard.eligibility = fresh.statusCard.eligibility
  pageData.statusCard.status = fresh.statusCard.status
  pageData.statusCard.examinationDate = fresh.statusCard.examinationDate
  pageData.statusCard.examinationSession = fresh.statusCard.examinationSession
  pageData.statusCard.examinationCenter = fresh.statusCard.examinationCenter
}

onMounted(async () => {
  try {
    const appRes = await fetchCurrentStudentApplicationApi()
    const examRes = await fetchStudentExaminationApi(appRes.data.id)
    const examData = examRes.data

    if (!examData.scheduled || !examData.schedule) {
      handleSelectState('Not Yet Scheduled')
      pageData.admissionCard.applicationReferenceNumber =
        examData.application_reference_number
      return
    }

    const mappedState: ExaminationPageState =
      examData.status === 'completed'
        ? 'Completed'
        : examData.status === 'cancelled'
          ? 'Cancelled'
          : 'Scheduled'
    handleSelectState(mappedState)

    pageData.statusCard.examinationDate = examData.schedule.exam_date || 'TBA'
    pageData.statusCard.examinationSession = examData.schedule.session_name
    pageData.statusCard.examinationCenter = examData.schedule.center_name

    pageData.schedule.examinationName = examData.schedule.examination_name
    pageData.schedule.date = examData.schedule.exam_date || 'TBA'
    pageData.schedule.startTime = examData.schedule.start_time
    pageData.schedule.endTime = examData.schedule.end_time
    pageData.schedule.examinationBuilding = examData.schedule.building
    pageData.schedule.roomNumber = examData.schedule.room_number
    pageData.schedule.seatNumber = examData.schedule.seat_number
    if (examData.schedule.center_address) {
      pageData.schedule.examinationCenterAddress = examData.schedule.center_address
    }

    if (examData.admission_card) {
      pageData.admissionCard.studentName =
        examData.admission_card.student_name || pageData.admissionCard.studentName
      pageData.admissionCard.studentNameKhmer =
        examData.admission_card.student_name_khmer || pageData.admissionCard.studentNameKhmer
      pageData.admissionCard.applicationReferenceNumber =
        examData.admission_card.application_reference_number
      pageData.admissionCard.examinationCenter = examData.admission_card.examination_center
      pageData.admissionCard.examinationDateAndTime = `${examData.admission_card.exam_date || 'TBA'} • ${examData.admission_card.start_time} – ${examData.admission_card.end_time}`
      pageData.admissionCard.roomAndSeatNumber = `${examData.admission_card.building} • ${examData.admission_card.room_number} • ${examData.admission_card.seat_number}`
      if (examData.admission_card.major_name) {
        pageData.admissionCard.degreeProgram = examData.admission_card.major_name
      }
      pageData.admissionCard.academicYear = examData.admission_card.academic_year
    }
  } catch {
    // Keep fallback sample examination state if no active application or backend offline
  }
})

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
