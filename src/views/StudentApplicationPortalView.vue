<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import BakongKhqrCard from '../components/payment/BakongKhqrCard.vue'
import AccordionPanel from '../components/common/AccordionPanel.vue'
import CheckboxCheck from '../components/common/CheckboxCheck.vue'
import NumberPopIn from '../components/common/NumberPopIn.vue'
import { useI18n } from '../i18n'
import { ApiError } from '../services/api'
import {
  createApplicationDraftApi,
  fetchApplicationByIdApi,
  fetchApplicationDocumentsApi,
  fetchMyApplicationsApi,
  getOrCreateCurrentApplicationApi,
  submitApplicationApi,
  updateAcademicBackgroundApi,
  updateApplicationPaymentApi,
  updatePersonalInfoApi,
  updateProgramSelectionApi,
  uploadApplicationDocumentApi,
  type ApiApplicationDocumentSlot,
  type ApiBakongKhqrPayload,
  type ApiPaymentReceiptSummary,
  type ApiStudentApplication,
} from '../services/applicationService'
import {
  fetchStudentExaminationApi,
  fetchStudentExaminationResultApi,
  type ApiStudentExaminationData,
  type ApiStudentExaminationResultData,
} from '../services/examinationService'
import {
  fetchFacultiesApi,
  fetchMajorsApi,
  getMajorStudyModes,
  type ApiFaculty,
  type ApiMajor,
} from '../services/programService'
import { authUser } from '../stores/auth'

type WizardStep = 1 | 2 | 3 | 4 | 5
type PaymentMethodCode = 'bakong_khqr'

const CAMBODIA_PROVINCES = [
  'Phnom Penh Capital',
  'Banteay Meanchey',
  'Battambang',
  'Kampong Cham',
  'Kampong Chhnang',
  'Kampong Speu',
  'Kampong Thom',
  'Kampot',
  'Kandal',
  'Kep',
  'Koh Kong',
  'Kratie',
  'Mondulkiri',
  'Oddar Meanchey',
  'Pailin',
  'Preah Sihanouk',
  'Preah Vihear',
  'Prey Veng',
  'Pursat',
  'Ratanakiri',
  'Siem Reap',
  'Stung Treng',
  'Svay Rieng',
  'Takeo',
  'Tboung Khmum',
]

const GRADUATION_YEARS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020']
const BACII_GRADES = ['Grade A', 'Grade B', 'Grade C', 'Grade D', 'Grade E']

const PAYMENT_METHODS: Array<{
  code: PaymentMethodCode
  label: string
  accountTitle: string
  accountNumber: string
  bankHint: string
}> = [
  {
    code: 'bakong_khqr',
    label: 'Bakong KHQR',
    accountTitle: 'ROYAL UNIVERSITY OF PHNOM PENH',
    accountNumber: 'rupp_admissions@aclb',
    bankHint: 'Scan official Bakong KHQR with any Cambodian banking app ($15.00 USD / 60,000 KHR)',
  },
]

const { t } = useI18n()

const isLoading = ref(true)
const loadError = ref('')
const isSaving = ref(false)
const isCreatingAnother = ref(false)
const toast = ref<{ type: 'success' | 'error'; message: string } | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null
const copiedKey = ref('')
const showSubmittedDetails = ref(false)

const applications = ref<ApiStudentApplication[]>([])
const application = ref<ApiStudentApplication | null>(null)
const faculties = ref<ApiFaculty[]>([])
const majors = ref<ApiMajor[]>([])
const docSlots = ref<ApiApplicationDocumentSlot[]>([])
const paymentReceipt = ref<ApiPaymentReceiptSummary | null>(null)
const uploadingType = ref<string | null>(null)

const examData = ref<ApiStudentExaminationData | null>(null)
const examResult = ref<ApiStudentExaminationResultData | null>(null)

const currentStep = ref<WizardStep>(1)

// Step 1: Program Form
const programForm = reactive({
  faculty_id: 0,
  major_id: 0,
  degree_level: "Bachelor's Degree",
  study_mode: '',
})

const NATIONALITY_OPTIONS = [
  'Cambodian',
  'Thai',
  'Vietnamese',
  'Laotian',
  'Chinese',
  'Japanese',
  'Korean',
  'Malaysian',
  'Singaporean',
  'Indonesian',
  'Filipino',
  'Myanmar',
  'Indian',
  'French',
  'American',
  'British',
  'Australian',
  'Canadian',
  'German',
  'Other',
] as const

function splitFullName(fullName?: string | null): { lastName: string; firstName: string } {
  const normalized = (fullName || '').trim().replace(/\s+/g, ' ')
  if (!normalized) return { lastName: '', firstName: '' }
  const parts = normalized.split(' ')
  if (parts.length === 1) {
    return { lastName: parts[0] || '', firstName: '' }
  }
  return {
    lastName: parts[0] || '',
    firstName: parts.slice(1).join(' '),
  }
}

function joinFullName(lastName: string, firstName: string): string {
  return [lastName.trim(), firstName.trim()].filter(Boolean).join(' ')
}

// Step 2: Personal + Academic Form
const infoForm = reactive({
  khmer_last_name: '',
  khmer_first_name: '',
  english_last_name: '',
  english_first_name: '',
  gender: 'Male' as 'Male' | 'Female' | 'Other',
  date_of_birth: '',
  nationality: 'Cambodian',
  place_of_birth: 'Phnom Penh Capital',
  email: '',
  phone: '',
  province_city: 'Phnom Penh Capital',
  district_khan: '',
  commune_sangkat: '',
  village: '',
  current_address: '',
  // Sibling Information
  siblings_total: '' as string | number,
  birth_order: '' as string | number,
  siblings_male: '' as string | number,
  siblings_female: '' as string | number,
  // Father's Information
  father_name_khmer: '',
  father_full_name: '',
  father_status: 'Alive' as '' | 'Alive' | 'Deceased',
  father_date_of_birth: '',
  father_nationality: 'Cambodian',
  father_ethnicity: 'Khmer',
  father_occupation: '',
  // Mother's Information
  mother_name_khmer: '',
  mother_full_name: '',
  mother_status: 'Alive' as '' | 'Alive' | 'Deceased',
  mother_date_of_birth: '',
  mother_nationality: 'Cambodian',
  mother_ethnicity: 'Khmer',
  mother_occupation: '',
  emergency_contact_phone: '',
  // High School
  high_school_name_khmer: '',
  high_school_graduation_year: '2026',
  high_school_province_city: 'Phnom Penh Capital',
  // Secondary School
  secondary_school_name: '',
  secondary_school_graduation_year: '',
  secondary_school_province_city: '',
  // Primary School
  primary_school_name: '',
  primary_school_graduation_year: '',
  primary_school_province_city: '',
  // BacII
  bacll_grade: 'Grade C',
  bacll_year: '2026',
  examination_place: '',
  examination_date: '',
  certificate_number: '',
})

// Step 4: Payment Form
const paymentForm = reactive<{
  payment_method: PaymentMethodCode
  payment_reference: string
  payment_amount: number
}>({
  payment_method: 'bakong_khqr',
  payment_reference: '',
  payment_amount: 15,
})

// Step 5: Declaration
const declarationAccepted = ref(false)

const isEditable = computed(() => {
  const status = application.value?.status
  return !status || status === 'draft' || status === 'need_correction'
})

const existingDraftApp = computed(
  () => applications.value.find((app) => app.status === 'draft') || null,
)

const appliedMajorIds = computed(() => {
  const set = new Set<number>()
  for (const app of applications.value) {
    if (
      app.id !== application.value?.id &&
      app.status !== 'rejected' &&
      app.major_id
    ) {
      set.add(app.major_id)
    }
  }
  return set
})

const showApplicationsBar = computed(
  () =>
    applications.value.length > 1 ||
    (Boolean(application.value) && !isEditable.value),
)

const filteredMajors = computed(() => {
  if (!programForm.faculty_id) return majors.value.filter((m) => m.is_active !== false)
  return majors.value.filter(
    (m) => m.faculty_id === programForm.faculty_id && m.is_active !== false,
  )
})

const selectedMajorObj = computed(() =>
  majors.value.find((m) => m.id === programForm.major_id) || null,
)

const availableStudyModesForSelectedMajor = computed(() =>
  getMajorStudyModes(selectedMajorObj.value),
)

const selectedFacultyObj = computed(() =>
  faculties.value.find((f) => f.id === programForm.faculty_id) || null,
)

const nationalityOptions = computed(() => {
  const current = infoForm.nationality.trim()
  if (current && !(NATIONALITY_OPTIONS as readonly string[]).includes(current)) {
    return [current, ...NATIONALITY_OPTIONS]
  }
  return [...NATIONALITY_OPTIONS]
})

const combinedKhmerFullName = computed(() =>
  joinFullName(infoForm.khmer_last_name, infoForm.khmer_first_name),
)

const combinedEnglishFullName = computed(() =>
  joinFullName(infoForm.english_last_name, infoForm.english_first_name),
)

function toNullableInt(value: string | number): number | null {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && Number.isInteger(parsed) ? parsed : null
}

const activePaymentMethodDetails = computed(() => {
  const base =
    PAYMENT_METHODS.find((m) => m.code === paymentForm.payment_method) ?? PAYMENT_METHODS[0]!
  if (base.code === 'bakong_khqr' && liveKhqr.value) {
    return {
      ...base,
      accountTitle: liveKhqr.value.merchant_name,
      accountNumber: liveKhqr.value.bakong_account_id,
      bankHint: `Scan dynamic Bakong KHQR with any Cambodian banking app ($${liveKhqr.value.fee_usd.toFixed(2)} USD / ${liveKhqr.value.fee_khr.toLocaleString()} KHR)`,
    }
  }
  return base
})

const liveKhqr = ref<ApiBakongKhqrPayload | null>(null)

function handleKhqrLoaded(payload: ApiBakongKhqrPayload) {
  liveKhqr.value = payload
  paymentForm.payment_amount = payload.fee_usd
}

const stepCompletion = computed(() => {
  const prog = application.value?.progress
  const hasReceipt =
    Boolean(paymentReceipt.value && paymentReceipt.value.status !== 'rejected' && paymentReceipt.value.status !== 'needs_replacement') ||
    Boolean(prog?.payment_receipt_uploaded)
  const paymentDone =
    Boolean(prog?.payment_completed) ||
    (Boolean(application.value?.payment_reference) && hasReceipt)

  return {
    1: Boolean(prog?.program_selection_completed),
    2: Boolean(prog?.personal_info_completed && prog?.academic_background_completed),
    3: Boolean(prog?.documents_completed),
    4: paymentDone,
    5: Boolean(prog?.submitted),
  }
})

const completedStepCount = computed(() => {
  let total = 0
  if (stepCompletion.value[1]) total++
  if (stepCompletion.value[2]) total++
  if (stepCompletion.value[3]) total++
  if (stepCompletion.value[4]) total++
  return total
})

const wizardSteps = [
  { num: 1 as WizardStep, short: 'Program', title: 'Choose Major' },
  { num: 2 as WizardStep, short: 'Info', title: 'Your Information' },
  { num: 3 as WizardStep, short: 'Docs', title: 'Documents' },
  { num: 4 as WizardStep, short: 'Payment', title: 'Fee Payment' },
  { num: 5 as WizardStep, short: 'Submit', title: 'Review & Send' },
]

function hydrateFormsFromApplication(app: ApiStudentApplication) {
  programForm.faculty_id = app.faculty_id || 0
  programForm.major_id = app.major_id || 0
  programForm.degree_level = app.degree_level || "Bachelor's Degree"

  const matchedMajor = majors.value.find((m) => m.id === programForm.major_id)
  const majorModes = getMajorStudyModes(matchedMajor)
  if (app.study_mode) {
    const matchedMode = majorModes.find(
      (mode) => mode.toLowerCase() === app.study_mode!.trim().toLowerCase(),
    )
    programForm.study_mode = matchedMode || majorModes[0] || app.study_mode
  } else if (majorModes[0]) {
    programForm.study_mode = majorModes[0]
  } else {
    programForm.study_mode = ''
  }

  const p = app.personal_info
  const khmerNameParts = splitFullName(p?.full_name_khmer)
  const englishNameParts = splitFullName(p?.full_name_english || authUser.value?.name)

  infoForm.khmer_last_name = khmerNameParts.lastName
  infoForm.khmer_first_name = khmerNameParts.firstName
  infoForm.english_last_name = englishNameParts.lastName
  infoForm.english_first_name = englishNameParts.firstName
  infoForm.gender = (p?.gender as 'Male' | 'Female' | 'Other') || 'Male'
  infoForm.date_of_birth = p?.date_of_birth ? p.date_of_birth.slice(0, 10) : ''
  infoForm.nationality = p?.nationality || 'Cambodian'
  infoForm.place_of_birth = p?.place_of_birth || 'Phnom Penh Capital'
  infoForm.email = p?.email || authUser.value?.email || ''
  infoForm.phone = p?.phone || ''
  infoForm.province_city = p?.province_city || 'Phnom Penh Capital'
  infoForm.district_khan = p?.district_khan || ''
  infoForm.commune_sangkat = p?.commune_sangkat || ''
  infoForm.village = p?.village || ''
  infoForm.current_address = p?.current_address || ''
  infoForm.siblings_total = p?.siblings_total ?? ''
  infoForm.birth_order = p?.birth_order ?? ''
  infoForm.siblings_male = p?.siblings_male ?? ''
  infoForm.siblings_female = p?.siblings_female ?? ''
  infoForm.father_name_khmer = p?.father_name_khmer || ''
  infoForm.father_full_name = p?.father_full_name || ''
  infoForm.father_status = (p?.father_status as '' | 'Alive' | 'Deceased') || 'Alive'
  infoForm.father_date_of_birth = p?.father_date_of_birth ? p.father_date_of_birth.slice(0, 10) : ''
  infoForm.father_nationality = p?.father_nationality || 'Cambodian'
  infoForm.father_ethnicity = p?.father_ethnicity || 'Khmer'
  infoForm.father_occupation = p?.father_occupation || ''
  infoForm.mother_name_khmer = p?.mother_name_khmer || ''
  infoForm.mother_full_name = p?.mother_full_name || ''
  infoForm.mother_status = (p?.mother_status as '' | 'Alive' | 'Deceased') || 'Alive'
  infoForm.mother_date_of_birth = p?.mother_date_of_birth ? p.mother_date_of_birth.slice(0, 10) : ''
  infoForm.mother_nationality = p?.mother_nationality || 'Cambodian'
  infoForm.mother_ethnicity = p?.mother_ethnicity || 'Khmer'
  infoForm.mother_occupation = p?.mother_occupation || ''
  infoForm.emergency_contact_phone = p?.emergency_contact_phone || ''

  const a = app.academic_background
  infoForm.high_school_name_khmer = a?.high_school_name_khmer || ''
  infoForm.high_school_graduation_year = a?.high_school_graduation_year || '2026'
  infoForm.high_school_province_city =
    a?.high_school_province_city || infoForm.province_city || 'Phnom Penh Capital'
  infoForm.secondary_school_name = a?.secondary_school_name || ''
  infoForm.secondary_school_graduation_year = a?.secondary_school_graduation_year || ''
  infoForm.secondary_school_province_city = a?.secondary_school_province_city || ''
  infoForm.primary_school_name = a?.primary_school_name || ''
  infoForm.primary_school_graduation_year = a?.primary_school_graduation_year || ''
  infoForm.primary_school_province_city = a?.primary_school_province_city || ''
  infoForm.bacll_grade = a?.bacll_grade || 'Grade C'
  infoForm.bacll_year = a?.bacll_year || infoForm.high_school_graduation_year || '2026'
  infoForm.examination_place = a?.examination_place || ''
  infoForm.examination_date = a?.examination_date || ''
  infoForm.certificate_number = a?.certificate_number || ''

  paymentForm.payment_method = 'bakong_khqr'
  paymentForm.payment_reference = app.payment_reference || ''
  paymentForm.payment_amount = app.payment_amount ? Number(app.payment_amount) : 15
  paymentReceipt.value = app.payment_receipt ?? null
  declarationAccepted.value = Boolean(app.declaration_accepted)
}

function syncApplicationInList(updated: ApiStudentApplication) {
  const idx = applications.value.findIndex((a) => a.id === updated.id)
  if (idx >= 0) {
    applications.value[idx] = updated
  } else {
    applications.value = [updated, ...applications.value]
  }
}

async function activateApplication(app: ApiStudentApplication, forceStep?: WizardStep) {
  application.value = app
  syncApplicationInList(app)
  liveKhqr.value = null
  examData.value = null
  examResult.value = null
  showSubmittedDetails.value = false
  hydrateFormsFromApplication(app)

  const docsRes = await fetchApplicationDocumentsApi(app.id)
  docSlots.value = docsRes.data.slots
  if (application.value) {
    application.value.progress = docsRes.data.progress
  }

  if (isEditable.value) {
    currentStep.value = forceStep ?? determineInitialWizardStep()
  } else {
    const [exRes, resRes] = await Promise.all([
      fetchStudentExaminationApi(app.id).catch(() => null),
      fetchStudentExaminationResultApi(app.id).catch(() => null),
    ])
    if (exRes) examData.value = exRes.data
    if (resRes) examResult.value = resRes.data
  }
}

async function selectApplication(appId: number) {
  if (application.value?.id === appId) return
  dismissToast()
  isLoading.value = true
  try {
    const res = await fetchApplicationByIdApi(appId)
    await activateApplication(res.data)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError ? error.message : 'Unable to switch application.',
    )
  } finally {
    isLoading.value = false
  }
}

async function handleApplyAnotherMajor() {
  dismissToast()
  if (existingDraftApp.value) {
    await selectApplication(existingDraftApp.value.id)
    return
  }

  isCreatingAnother.value = true
  try {
    const res = await createApplicationDraftApi(undefined, application.value?.id)
    await activateApplication(res.data, 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    showToast(
      'success',
      res.copied_from_previous
        ? 'New application created! Your personal info, academic history, and documents were copied automatically.'
        : 'New application draft created. Please select your new major.',
    )
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError
        ? error.message
        : 'Unable to start a new application right now.',
    )
  } finally {
    isCreatingAnother.value = false
  }
}

function determineInitialWizardStep(): WizardStep {
  if (!stepCompletion.value[1]) return 1
  if (!stepCompletion.value[2]) return 2
  if (!stepCompletion.value[3]) return 3
  if (!stepCompletion.value[4]) return 4
  return 5
}

async function loadPortalData() {
  isLoading.value = true
  loadError.value = ''
  try {
    const [facRes, majRes, appsRes] = await Promise.all([
      fetchFacultiesApi().catch(() => ({ data: [] as ApiFaculty[] })),
      fetchMajorsApi().catch(() => ({ data: [] as ApiMajor[] })),
      fetchMyApplicationsApi().catch(() => ({ message: '', data: [] as ApiStudentApplication[] })),
    ])

    faculties.value = facRes.data.filter((f) => f.is_active !== false)
    majors.value = majRes.data.filter((m) => m.is_active !== false)
    applications.value = appsRes.data

    const activeApp =
      appsRes.data.length > 0
        ? (await fetchApplicationByIdApi(appsRes.data[0]!.id)).data
        : await getOrCreateCurrentApplicationApi()

    await activateApplication(activeApp)
  } catch (error) {
    loadError.value =
      error instanceof Error
        ? error.message
        : 'Unable to load your application. Please try again.'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadPortalData()
})

function selectFaculty(facultyId: number) {
  programForm.faculty_id = facultyId
  const matching = majors.value.filter(
    (m) => m.faculty_id === facultyId && m.is_active !== false,
  )
  if (!matching.some((m) => m.id === programForm.major_id)) {
    if (matching[0]) {
      selectMajor(matching[0])
    } else {
      programForm.major_id = 0
    }
  }
}

function selectMajor(major: ApiMajor) {
  programForm.faculty_id = major.faculty_id
  programForm.major_id = major.id
  programForm.degree_level = major.degree_level || "Bachelor's Degree"
  const modes = getMajorStudyModes(major)
  const existingMatch = modes.find(
    (mode) => mode.toLowerCase() === programForm.study_mode.trim().toLowerCase(),
  )
  programForm.study_mode = existingMatch || modes[0] || ''
}

function handleFacultySelectChange(event: Event) {
  const id = Number((event.target as HTMLSelectElement).value)
  if (!id) {
    programForm.faculty_id = 0
    programForm.major_id = 0
    programForm.study_mode = ''
    return
  }
  selectFaculty(id)
}

function handleMajorSelectChange(event: Event) {
  const id = Number((event.target as HTMLSelectElement).value)
  const major = filteredMajors.value.find((m) => m.id === id)
  if (!major) {
    programForm.major_id = 0
    programForm.study_mode = ''
    return
  }
  selectMajor(major)
}

function dismissToast() {
  if (toastTimer) {
    clearTimeout(toastTimer)
    toastTimer = null
  }
  toast.value = null
}

function showToast(type: 'success' | 'error', message: string) {
  dismissToast()
  toast.value = { type, message }
  toastTimer = setTimeout(() => {
    toast.value = null
    toastTimer = null
  }, type === 'error' ? 5500 : 4000)
}

onBeforeUnmount(() => {
  dismissToast()
})

function goToStep(step: WizardStep) {
  dismissToast()
  currentStep.value = step
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function saveStep1Program(advance = true) {
  if (!application.value) return
  dismissToast()

  if (!programForm.faculty_id || !programForm.major_id) {
    showToast('error', 'Please select a faculty and major to continue.')
    return
  }

  if (
    availableStudyModesForSelectedMajor.value.length > 0 &&
    !availableStudyModesForSelectedMajor.value.includes(programForm.study_mode)
  ) {
    showToast('error', 'Please select one of the available study modes for this major.')
    return
  }

  isSaving.value = true
  try {
    const res = await updateProgramSelectionApi(application.value.id, {
      faculty_id: programForm.faculty_id,
      major_id: programForm.major_id,
      degree_level: programForm.degree_level,
      study_mode: programForm.study_mode,
    })
    application.value = res.data
    syncApplicationInList(res.data)
    hydrateFormsFromApplication(res.data)
    if (advance) {
      if (stepCompletion.value[2] && stepCompletion.value[3] && !stepCompletion.value[4]) {
        goToStep(4)
        showToast('success', 'Program saved! Your personal info and documents are already complete — proceed to payment.')
      } else {
        goToStep(2)
      }
    } else {
      showToast('success', 'Program selection saved.')
    }
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError ? error.message : 'Could not save program selection.',
    )
  } finally {
    isSaving.value = false
  }
}

async function saveStep2Info(asDraft = false) {
  if (!application.value) return
  dismissToast()

  if (!asDraft) {
    if (
      !infoForm.khmer_last_name.trim() ||
      !infoForm.khmer_first_name.trim() ||
      !infoForm.english_last_name.trim() ||
      !infoForm.english_first_name.trim()
    ) {
      showToast('error', 'Please enter your first name and last name in both Khmer and English.')
      return
    }
    if (!infoForm.date_of_birth) {
      showToast('error', 'Please select your date of birth.')
      return
    }
    if (!infoForm.phone.trim()) {
      showToast('error', 'Please enter your phone number.')
      return
    }
    if (!infoForm.district_khan.trim() || !infoForm.current_address.trim()) {
      showToast('error', 'Please enter your district/khan and current address.')
      return
    }
    if (!infoForm.emergency_contact_phone.trim()) {
      showToast('error', 'Please enter an emergency contact phone number.')
      return
    }
    if (!infoForm.high_school_name_khmer.trim()) {
      showToast('error', 'Please enter your high school name.')
      return
    }
    if (!infoForm.examination_place.trim()) {
      showToast('error', 'Please enter your BacII examination place.')
      return
    }
  }

  isSaving.value = true
  try {
    await updatePersonalInfoApi(application.value.id, {
      save_as_draft: asDraft,
      full_name_khmer: combinedKhmerFullName.value || null,
      full_name_english: combinedEnglishFullName.value || null,
      gender: infoForm.gender,
      date_of_birth: infoForm.date_of_birth || null,
      nationality: infoForm.nationality.trim() || 'Cambodian',
      place_of_birth: infoForm.place_of_birth || infoForm.province_city,
      email: infoForm.email.trim() || authUser.value?.email || null,
      phone: infoForm.phone.trim() || null,
      province_city: infoForm.province_city,
      district_khan: infoForm.district_khan.trim() || null,
      commune_sangkat: infoForm.commune_sangkat.trim() || null,
      village: infoForm.village.trim() || null,
      current_address: infoForm.current_address.trim() || null,
      siblings_total: toNullableInt(infoForm.siblings_total),
      birth_order: toNullableInt(infoForm.birth_order),
      siblings_male: toNullableInt(infoForm.siblings_male),
      siblings_female: toNullableInt(infoForm.siblings_female),
      father_name_khmer: infoForm.father_name_khmer.trim() || null,
      father_full_name: infoForm.father_full_name.trim() || null,
      father_status: infoForm.father_status || null,
      father_date_of_birth: infoForm.father_date_of_birth || null,
      father_nationality: infoForm.father_nationality.trim() || null,
      father_ethnicity: infoForm.father_ethnicity.trim() || null,
      father_occupation: infoForm.father_occupation.trim() || null,
      mother_name_khmer: infoForm.mother_name_khmer.trim() || null,
      mother_full_name: infoForm.mother_full_name.trim() || null,
      mother_status: infoForm.mother_status || null,
      mother_date_of_birth: infoForm.mother_date_of_birth || null,
      mother_nationality: infoForm.mother_nationality.trim() || null,
      mother_ethnicity: infoForm.mother_ethnicity.trim() || null,
      mother_occupation: infoForm.mother_occupation.trim() || null,
      emergency_contact_phone: infoForm.emergency_contact_phone.trim() || null,
    })

    const acadRes = await updateAcademicBackgroundApi(application.value.id, {
      save_as_draft: asDraft,
      high_school_name_khmer: infoForm.high_school_name_khmer.trim() || null,
      high_school_graduation_year: infoForm.high_school_graduation_year || null,
      high_school_province_city: infoForm.high_school_province_city || infoForm.province_city,
      secondary_school_name: infoForm.secondary_school_name.trim() || null,
      secondary_school_graduation_year: infoForm.secondary_school_graduation_year.trim() || null,
      secondary_school_province_city: infoForm.secondary_school_province_city.trim() || null,
      primary_school_name: infoForm.primary_school_name.trim() || null,
      primary_school_graduation_year: infoForm.primary_school_graduation_year.trim() || null,
      primary_school_province_city: infoForm.primary_school_province_city.trim() || null,
      bacll_grade: infoForm.bacll_grade || null,
      bacll_year: infoForm.bacll_year || null,
      examination_place: infoForm.examination_place.trim() || null,
      examination_date: infoForm.examination_date.trim() || null,
      certificate_number: infoForm.certificate_number.trim() || null,
    })

    application.value = acadRes.data
    syncApplicationInList(acadRes.data)
    hydrateFormsFromApplication(acadRes.data)

    if (asDraft) {
      showToast('success', 'Draft saved. You can continue anytime.')
    } else {
      goToStep(3)
    }
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError
        ? error.message
        : 'Please check all required fields and try again.',
    )
  } finally {
    isSaving.value = false
  }
}

async function handleFileUpload(documentType: string, event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !application.value) return

  dismissToast()
  uploadingType.value = documentType
  try {
    const res = await uploadApplicationDocumentApi(application.value.id, documentType, file)
    if (application.value) {
      application.value.progress = res.progress
    }

    if (documentType === 'payment_receipt') {
      paymentReceipt.value = {
        id: res.data.id,
        original_name: res.data.original_name,
        status: res.data.status,
        status_label: res.data.status_label,
        formatted_file_size: res.data.formatted_file_size,
        rejection_reason: null,
        uploaded_at: new Date().toISOString(),
      }
      showToast('success', 'Payment slip uploaded successfully.')
    } else {
      const docsRes = await fetchApplicationDocumentsApi(application.value.id)
      docSlots.value = docsRes.data.slots
      if (application.value) {
        application.value.progress = docsRes.data.progress
      }
      showToast('success', 'Document uploaded.')
    }
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError
        ? error.message
        : 'Upload failed. Please use JPG, PNG, or PDF under 5 MB.',
    )
  } finally {
    uploadingType.value = null
    input.value = ''
  }
}

function proceedFromStep3() {
  dismissToast()
  const missingRequired = docSlots.value.filter(
    (s) =>
      s.required &&
      (!s.uploaded ||
        s.document?.status === 'rejected' ||
        s.document?.status === 'needs_replacement'),
  )
  if (missingRequired.length > 0) {
    const names = missingRequired.map((s) => s.title || s.label || s.document_type).join(', ')
    showToast('error', `Please upload required documents before continuing: ${names}.`)
    return
  }
  goToStep(4)
}

async function saveStep4Payment(advance = true) {
  if (!application.value) return
  dismissToast()

  if (!paymentReceipt.value || paymentReceipt.value.status === 'rejected' || paymentReceipt.value.status === 'needs_replacement') {
    showToast('error', 'Please upload a screenshot or photo of your payment slip first.')
    return
  }

  if (!paymentForm.payment_reference.trim() || paymentForm.payment_reference.trim().length < 3) {
    showToast('error', 'Please enter the Transaction / Reference ID from your bank receipt.')
    return
  }

  isSaving.value = true
  try {
    const res = await updateApplicationPaymentApi(application.value.id, {
      payment_method: paymentForm.payment_method,
      payment_reference: paymentForm.payment_reference.trim(),
      payment_amount: paymentForm.payment_amount,
    })
    application.value = res.data
    syncApplicationInList(res.data)
    hydrateFormsFromApplication(res.data)
    if (advance) {
      goToStep(5)
    } else {
      showToast('success', 'Payment details saved.')
    }
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError ? error.message : 'Unable to save payment details.',
    )
  } finally {
    isSaving.value = false
  }
}

async function handleFinalSubmit() {
  if (!application.value) return
  dismissToast()

  if (!stepCompletion.value[1]) {
    showToast('error', 'Please select your faculty and major in Step 1.')
    currentStep.value = 1
    return
  }
  if (!stepCompletion.value[2]) {
    showToast('error', 'Please complete your personal and high school information in Step 2.')
    currentStep.value = 2
    return
  }
  if (!stepCompletion.value[3]) {
    showToast('error', 'Please upload all 4 required documents in Step 3.')
    currentStep.value = 3
    return
  }
  if (!stepCompletion.value[4]) {
    showToast('error', 'Please upload your payment slip and transaction ID in Step 4.')
    currentStep.value = 4
    return
  }
  if (!declarationAccepted.value) {
    showToast('error', 'Please tick the confirmation checkbox before submitting.')
    return
  }

  isSaving.value = true
  try {
    const res = await submitApplicationApi(application.value.id, true, true)
    application.value = res.data
    syncApplicationInList(res.data)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    showToast('success', 'Application submitted successfully!')
  } catch (error) {
    showToast(
      'error',
      error instanceof ApiError ? error.message : 'Unable to submit application.',
    )
  } finally {
    isSaving.value = false
  }
}

async function copyText(key: string, value: string) {
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = ''
    }, 2000)
  } catch {
    // Clipboard unavailable
  }
}

function handlePrintExamPass() {
  window.print()
}

function slotTitle(slot: ApiApplicationDocumentSlot): string {
  return slot.title || slot.label || slot.document_type
}

function slotAcceptAttr(slot: ApiApplicationDocumentSlot): string {
  const mimes = slot.accepted_mimes || slot.accepted_formats || ['jpg', 'jpeg', 'png', 'pdf']
  return mimes
    .map((m) => {
      const low = m.toLowerCase()
      if (low === 'pdf') return 'application/pdf,.pdf'
      if (low === 'png') return 'image/png,.png'
      return 'image/jpeg,.jpg,.jpeg'
    })
    .join(',')
}

function paymentMethodLabel(code?: string | null): string {
  return PAYMENT_METHODS.find((m) => m.code === code)?.label || code || 'KHQR / Bank Transfer'
}
</script>

<template>
  <main class="max-w-3xl mx-auto px-4 pt-4 pb-28 sm:py-8">
    <!-- Feedback Toast -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 -translate-y-2 sm:translate-y-0 sm:translate-x-4"
        enter-to-class="opacity-100 translate-y-0 sm:translate-x-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0 sm:translate-x-0"
        leave-to-class="opacity-0 -translate-y-2 sm:translate-y-0 sm:translate-x-4"
      >
        <div
          v-if="toast"
          :role="toast.type === 'error' ? 'alert' : 'status'"
          :aria-live="toast.type === 'error' ? 'assertive' : 'polite'"
          class="print:hidden fixed top-4 left-4 right-4 sm:left-auto sm:right-5 sm:top-5 sm:w-full sm:max-w-sm z-50 flex items-start gap-3 p-3.5 rounded-xl border shadow-lg text-[13px] font-medium"
          :class="
            toast.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
              : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
          "
        >
          <svg
            v-if="toast.type === 'error'"
            class="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626]"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fill-rule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z"
              clip-rule="evenodd"
            />
          </svg>
          <svg
            v-else
            class="w-5 h-5 shrink-0 mt-0.5 text-[#16A34A]"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fill-rule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
              clip-rule="evenodd"
            />
          </svg>

          <span class="flex-1 leading-snug">{{ t(toast.message) }}</span>

          <button
            type="button"
            aria-label="Dismiss notification"
            class="shrink-0 p-0.5 rounded-lg opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
            @click="dismissToast"
          >
            <svg class="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
              />
            </svg>
          </button>
        </div>
      </Transition>
    </Teleport>

    <!-- Loading State -->
    <div
      v-if="isLoading"
      class="bg-white rounded-2xl border border-[#E5E7EB] p-8 text-center my-6"
    >
      <div
        class="w-9 h-9 mx-auto rounded-full border-3 border-[#781D2B] border-t-transparent animate-spin mb-3"
      ></div>
      <p class="text-[14px] font-medium text-[#4B5563]">Loading your application...</p>
    </div>

    <!-- Load Error -->
    <div
      v-else-if="loadError"
      class="bg-white rounded-2xl border border-[#FECACA] p-6 text-center my-6"
    >
      <p class="text-[14px] font-semibold text-[#B91C1C] mb-3">{{ loadError }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-[#781D2B] text-white text-[13.5px] font-semibold cursor-pointer"
        @click="loadPortalData"
      >
        Retry
      </button>
    </div>

    <!-- ===================================================================== -->
    <!-- MULTI-APPLICATION SWITCHER & APPLY FOR ANOTHER MAJOR BAR              -->
    <!-- ===================================================================== -->
    <div
      v-if="!isLoading && !loadError && showApplicationsBar"
      class="print:hidden mb-4 bg-white rounded-2xl border border-[#E5E7EB] p-3.5 sm:p-4 shadow-2xs space-y-3"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[12px] font-bold uppercase tracking-wider text-[#6B7280]">
          My Applications (<NumberPopIn :value="applications.length" />)
        </span>

        <button
          type="button"
          :disabled="isCreatingAnother"
          class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
          @click="handleApplyAnotherMajor"
        >
          <span v-if="isCreatingAnother">Creating...</span>
          <span v-else-if="existingDraftApp && application?.id !== existingDraftApp.id">
            Continue Draft
          </span>
          <span v-else>+ Apply for Another Major</span>
        </button>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          v-for="appItem in applications"
          :key="appItem.id"
          type="button"
          class="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-[12.5px] transition-all cursor-pointer max-w-full"
          :class="
            application?.id === appItem.id
              ? 'bg-[#FDF2F4] border-[#781D2B] text-[#781D2B] font-bold shadow-2xs'
              : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#374151] hover:border-[#D1D5DB]'
          "
          @click="selectApplication(appItem.id)"
        >
          <span class="truncate max-w-[180px] sm:max-w-[220px]">
            {{ appItem.major?.name || 'New Application Draft' }}
          </span>
          <span
            class="text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0"
            :class="
              appItem.status === 'approved'
                ? 'bg-[#DCFCE7] text-[#166534]'
                : appItem.status === 'rejected'
                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                  : appItem.status === 'draft'
                    ? 'bg-[#E5E7EB] text-[#374151]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
            "
          >
            {{ appItem.status_label }}
          </span>
        </button>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- MODE 1: MOBILE-FIRST 5-STEP APPLICATION WIZARD (Draft / Correction)   -->
    <!-- ===================================================================== -->
    <template v-if="!isLoading && !loadError && application && isEditable">
      <!-- Officer Correction Banner -->
      <div
        v-if="application.status === 'need_correction'"
        class="mb-4 p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]"
      >
        <div class="flex items-start gap-2.5">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            class="shrink-0 mt-0.5 text-[#D97706]"
          >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
          <div class="min-w-0">
            <p class="text-[13.5px] font-bold">Action Needed — Please Update &amp; Resubmit</p>
            <p class="text-[13px] mt-1 leading-relaxed">
              {{ application.correction_reason || application.officer_feedback }}
            </p>
            <p v-if="application.required_document_or_info" class="text-[12px] font-semibold mt-1">
              Item to fix: {{ application.required_document_or_info }}
            </p>
            <p v-if="application.correction_deadline" class="text-[12px] mt-0.5">
              Deadline: {{ application.correction_deadline }}
            </p>
          </div>
        </div>
      </div>

      <!-- Compact Progress Header & Step Pills -->
      <div class="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 mb-4 shadow-2xs">
        <div class="flex items-center justify-between gap-2 mb-3">
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-[#781D2B]">
              {{ application.academic_year }} Intake · {{ application.reference_number }}
            </span>
            <h1 class="text-[17px] sm:text-[19px] font-bold text-[#111827]">
              Step <NumberPopIn :value="currentStep" /> of 5 — {{ wizardSteps[currentStep - 1]?.title }}
            </h1>
          </div>
          <span
            class="text-[12px] font-bold px-2.5 py-1 rounded-full bg-[#FDF2F4] text-[#781D2B] shrink-0"
          >
            <NumberPopIn :value="completedStepCount" />/4 Ready
          </span>
        </div>

        <!-- Tap-to-Switch Step Pills (Scrollable on narrow phones) -->
        <div class="grid grid-cols-5 gap-1.5">
          <button
            v-for="step in wizardSteps"
            :key="step.num"
            type="button"
            class="flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-center transition-all cursor-pointer"
            :class="
              currentStep === step.num
                ? 'bg-[#781D2B] border-[#781D2B] text-white shadow-2xs'
                : stepCompletion[step.num]
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#6B7280] hover:border-[#D1D5DB]'
            "
            @click="goToStep(step.num)"
          >
            <span class="text-[11px] font-bold leading-none mb-1">
              {{ stepCompletion[step.num] && currentStep !== step.num ? '✓' : step.num }}
            </span>
            <span class="text-[11px] font-semibold leading-none truncate max-w-full">
              {{ step.short }}
            </span>
          </button>
        </div>
      </div>

      <!-- ================= STEP 1: CHOOSE PROGRAM ================= -->
      <section
        v-if="currentStep === 1"
        class="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-6 space-y-5"
      >
        <div
          v-if="applications.length > 1 && stepCompletion[2] && stepCompletion[3]"
          class="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-[12.5px] font-medium text-[#166534]"
        >
          Your personal info, family info, education history, and documents were copied from your previous application. Just pick a new major and complete payment.
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              for="portal-faculty-select"
              class="block text-[13px] font-bold text-[#1F2937] mb-1.5"
            >
              1. Select Faculty <span class="text-[#781D2B]">*</span>
            </label>
            <select
              id="portal-faculty-select"
              :value="programForm.faculty_id"
              :disabled="faculties.length === 0"
              class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[14.5px] text-[#111827] bg-white disabled:bg-[#F3F4F6] disabled:text-[#6B7280] focus:outline-none focus:border-[#781D2B]"
              @change="handleFacultySelectChange"
            >
              <option :value="0" disabled>
                {{ faculties.length === 0 ? 'No active faculties available' : '-- Choose a faculty --' }}
              </option>
              <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
                {{ fac.name }}
              </option>
            </select>
            <p v-if="faculties.length === 0" class="text-[12px] text-[#6B7280] mt-1.5">
              No active faculties available yet. Please ask an administrator to add faculties &amp; majors.
            </p>
          </div>

          <div>
            <label
              for="portal-major-select"
              class="block text-[13px] font-bold text-[#1F2937] mb-1.5"
            >
              2. Select Major / Degree Program <span class="text-[#781D2B]">*</span>
            </label>
            <select
              id="portal-major-select"
              :value="programForm.major_id"
              :disabled="!programForm.faculty_id || filteredMajors.length === 0"
              class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[14.5px] text-[#111827] bg-white disabled:bg-[#F3F4F6] disabled:text-[#6B7280] focus:outline-none focus:border-[#781D2B]"
              @change="handleMajorSelectChange"
            >
              <option :value="0" disabled>
                {{
                  !programForm.faculty_id
                    ? 'Select a faculty first'
                    : filteredMajors.length === 0
                      ? 'No active majors in this faculty'
                      : '-- Choose a major --'
                }}
              </option>
              <option
                v-for="maj in filteredMajors"
                :key="maj.id"
                :value="maj.id"
                :disabled="appliedMajorIds.has(maj.id)"
              >
                {{ maj.name }}{{ appliedMajorIds.has(maj.id) ? ' (Already Applied)' : '' }}
              </option>
            </select>
            <p
              v-if="programForm.faculty_id && filteredMajors.length > 0"
              class="text-[11.5px] text-[#6B7280] mt-1"
            >
              {{ filteredMajors.length }}
              {{ filteredMajors.length === 1 ? 'major' : 'majors' }} available in this faculty
            </p>
          </div>
        </div>

        <div
          v-if="selectedMajorObj"
          class="rounded-xl border border-[#EBCFD4] bg-[#FDF2F4]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <div class="min-w-0">
            <p class="text-[11.5px] font-semibold uppercase tracking-wide text-[#781D2B]">
              {{ selectedFacultyObj?.name || 'Selected Program' }}
            </p>
            <p class="text-[14px] font-bold text-[#111827] truncate">
              {{ selectedMajorObj.name }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <span
              class="text-[11.5px] font-medium px-2 py-0.5 rounded-md bg-white text-[#374151] border border-[#E5E7EB]"
            >
              {{ selectedMajorObj.degree_level || "Bachelor's Degree" }}
            </span>
            <span
              v-for="mode in availableStudyModesForSelectedMajor"
              :key="mode"
              class="text-[11.5px] font-medium px-2 py-0.5 rounded-md bg-white text-[#781D2B] border border-[#EBCFD4]"
            >
              {{ mode }}
            </span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          <div>
            <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
              Study Shift / Mode <span class="text-[#781D2B]">*</span>
            </label>
            <select
              v-model="programForm.study_mode"
              :disabled="availableStudyModesForSelectedMajor.length === 0"
              class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[14.5px] bg-white disabled:bg-[#F3F4F6] disabled:text-[#6B7280] focus:outline-none focus:border-[#781D2B]"
            >
              <option
                v-if="availableStudyModesForSelectedMajor.length === 0"
                value=""
                disabled
              >
                Select a major first
              </option>
              <option
                v-for="mode in availableStudyModesForSelectedMajor"
                :key="mode"
                :value="mode"
              >
                {{ mode }}
              </option>
            </select>
            <p
              v-if="availableStudyModesForSelectedMajor.length > 0"
              class="text-[11.5px] text-[#6B7280] mt-1"
            >
              {{ availableStudyModesForSelectedMajor.length }} study
              {{ availableStudyModesForSelectedMajor.length === 1 ? 'mode' : 'modes' }}
              available for this major
            </p>
          </div>

          <div>
            <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
              Degree Level
            </label>
            <select
              v-model="programForm.degree_level"
              class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[14.5px] bg-white focus:outline-none focus:border-[#781D2B]"
            >
              <option value="Bachelor's Degree">Bachelor's Degree</option>
              <option value="Master's Degree">Master's Degree</option>
              <option value="Diploma / Foundation">Diploma / Foundation</option>
              <option
                v-if="
                  programForm.degree_level &&
                  ![
                    `Bachelor's Degree`,
                    `Master's Degree`,
                    'Diploma / Foundation',
                  ].includes(programForm.degree_level)
                "
                :value="programForm.degree_level"
              >
                {{ programForm.degree_level }}
              </option>
            </select>
          </div>
        </div>
      </section>

      <!-- ================= STEP 2: PERSONAL & HIGH SCHOOL INFO ================= -->
      <section v-else-if="currentStep === 2" class="space-y-4">
        <!-- Card A: Basic Identity -->
        <div class="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-6 space-y-4">
          <h2 class="text-[15px] font-bold text-[#111827] pb-2 border-b border-[#F3F4F6]">
            Personal Details
          </h2>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Last Name in Khmer <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.khmer_last_name"
                type="text"
                placeholder="ឧ. ចាន់"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                First Name in Khmer <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.khmer_first_name"
                type="text"
                placeholder="ឧ. សុខា"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Last Name in English <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.english_last_name"
                type="text"
                placeholder="e.g. CHAN"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                First Name in English <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.english_first_name"
                type="text"
                placeholder="e.g. SOKHA"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Gender <span class="text-[#781D2B]">*</span>
              </label>
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="g in (['Male', 'Female'] as const)"
                  :key="g"
                  type="button"
                  class="h-12 rounded-xl border font-semibold text-[14px] transition-colors cursor-pointer"
                  :class="
                    infoForm.gender === g
                      ? 'bg-[#781D2B] border-[#781D2B] text-white'
                      : 'bg-white border-[#D1D5DB] text-[#374151]'
                  "
                  @click="infoForm.gender = g"
                >
                  {{ g }}
                </button>
              </div>
            </div>

            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Date of Birth <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.date_of_birth"
                type="date"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Nationality <span class="text-[#781D2B]">*</span>
              </label>
              <select
                v-model="infoForm.nationality"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              >
                <option v-for="nat in nationalityOptions" :key="nat" :value="nat">
                  {{ nat }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Place of Birth <span class="text-[#781D2B]">*</span>
              </label>
              <select
                v-model="infoForm.place_of_birth"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              >
                <option v-for="prov in CAMBODIA_PROVINCES" :key="prov" :value="prov">
                  {{ prov }}
                </option>
              </select>
            </div>
          </div>
        </div>

        <!-- Card B: Contact & Address -->
        <div class="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-6 space-y-4">
          <h2 class="text-[15px] font-bold text-[#111827] pb-2 border-b border-[#F3F4F6]">
            Phone &amp; Current Address
          </h2>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Phone / Telegram Number <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.phone"
                type="tel"
                inputmode="tel"
                placeholder="e.g. 012 345 678"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Email Address <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.email"
                type="email"
                inputmode="email"
                placeholder="you@example.com"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                Current Province / City <span class="text-[#781D2B]">*</span>
              </label>
              <select
                v-model="infoForm.province_city"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              >
                <option v-for="prov in CAMBODIA_PROVINCES" :key="prov" :value="prov">
                  {{ prov }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                District / Khan <span class="text-[#781D2B]">*</span>
              </label>
              <input
                v-model="infoForm.district_khan"
                type="text"
                placeholder="e.g. Tuol Kouk"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>
          </div>

          <div>
            <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
              Street / Village / Current Address <span class="text-[#781D2B]">*</span>
            </label>
            <input
              v-model="infoForm.current_address"
              type="text"
              placeholder="e.g. Street 271, Sangkat Tuek Laak"
              class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
            />
          </div>

          <div>
            <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
              Emergency Contact Phone <span class="text-[#781D2B]">*</span>
            </label>
            <input
              v-model="infoForm.emergency_contact_phone"
              type="tel"
              inputmode="tel"
              placeholder="e.g. 012 999 888"
              class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
            />
          </div>
        </div>

        <!-- Card B2: Family Information -->
        <div class="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-6 space-y-5">
          <h2 class="text-[15px] font-bold text-[#111827] pb-2 border-b border-[#F3F4F6]">
            Family Information
          </h2>

          <!-- Sibling Information -->
          <div class="space-y-3">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#781D2B]">
              Sibling Information
            </p>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Total Siblings
                </label>
                <input
                  v-model="infoForm.siblings_total"
                  type="number"
                  min="0"
                  max="50"
                  inputmode="numeric"
                  placeholder="e.g. 3"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Birth Order
                </label>
                <input
                  v-model="infoForm.birth_order"
                  type="number"
                  min="1"
                  max="50"
                  inputmode="numeric"
                  placeholder="e.g. 1"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Male
                </label>
                <input
                  v-model="infoForm.siblings_male"
                  type="number"
                  min="0"
                  max="50"
                  inputmode="numeric"
                  placeholder="e.g. 1"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Female
                </label>
                <input
                  v-model="infoForm.siblings_female"
                  type="number"
                  min="0"
                  max="50"
                  inputmode="numeric"
                  placeholder="e.g. 2"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>
          </div>

          <!-- Father's Information -->
          <div class="space-y-3 pt-2 border-t border-[#F3F4F6]">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#781D2B]">
              Father's Information
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Full Name (Khmer)
                </label>
                <input
                  v-model="infoForm.father_name_khmer"
                  type="text"
                  placeholder="ឧ. លៀង សុន"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Full Name (English)
                </label>
                <input
                  v-model="infoForm.father_full_name"
                  type="text"
                  placeholder="e.g. LEANG SON"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Status
                </label>
                <select
                  v-model="infoForm.father_status"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option value="Alive">Alive (រស់រានមានជីវិត)</option>
                  <option value="Deceased">Deceased (ទទួលមរណភាព)</option>
                </select>
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Date of Birth
                </label>
                <input
                  v-model="infoForm.father_date_of_birth"
                  type="date"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Nationality
                </label>
                <input
                  v-model="infoForm.father_nationality"
                  type="text"
                  placeholder="e.g. Cambodian / ខ្មែរ"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Ethnicity
                </label>
                <input
                  v-model="infoForm.father_ethnicity"
                  type="text"
                  placeholder="e.g. Khmer / ខ្មែរ"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Occupation
                </label>
                <input
                  v-model="infoForm.father_occupation"
                  type="text"
                  placeholder="e.g. កសិករ / Farmer"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>
          </div>

          <!-- Mother's Information -->
          <div class="space-y-3 pt-2 border-t border-[#F3F4F6]">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#781D2B]">
              Mother's Information
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Full Name (Khmer)
                </label>
                <input
                  v-model="infoForm.mother_name_khmer"
                  type="text"
                  placeholder="ឧ. អម អាង"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Full Name (English)
                </label>
                <input
                  v-model="infoForm.mother_full_name"
                  type="text"
                  placeholder="e.g. ORM ANG"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Status
                </label>
                <select
                  v-model="infoForm.mother_status"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option value="Alive">Alive (រស់រានមានជីវិត)</option>
                  <option value="Deceased">Deceased (ទទួលមរណភាព)</option>
                </select>
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Date of Birth
                </label>
                <input
                  v-model="infoForm.mother_date_of_birth"
                  type="date"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Nationality
                </label>
                <input
                  v-model="infoForm.mother_nationality"
                  type="text"
                  placeholder="e.g. Cambodian / ខ្មែរ"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Ethnicity
                </label>
                <input
                  v-model="infoForm.mother_ethnicity"
                  type="text"
                  placeholder="e.g. Khmer / ខ្មែរ"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Occupation
                </label>
                <input
                  v-model="infoForm.mother_occupation"
                  type="text"
                  placeholder="e.g. កសិករ / Farmer"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Card C: School History & BacII -->
        <div class="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-6 space-y-5">
          <h2 class="text-[15px] font-bold text-[#111827] pb-2 border-b border-[#F3F4F6]">
            Education History &amp; BacII Information
          </h2>

          <!-- High School -->
          <div class="space-y-3">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#781D2B]">
              High School Information
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  High School Name (Khmer) <span class="text-[#781D2B]">*</span>
                </label>
                <input
                  v-model="infoForm.high_school_name_khmer"
                  type="text"
                  placeholder="ឧ. វិទ្យាល័យព្រះស៊ីសុវត្ថិ"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Graduation Year <span class="text-[#781D2B]">*</span>
                </label>
                <select
                  v-model="infoForm.high_school_graduation_year"
                  class="w-full h-12 px-3 rounded-xl border border-[#D1D5DB] text-[14.5px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option v-for="yr in GRADUATION_YEARS" :key="yr" :value="yr">{{ yr }}</option>
                </select>
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Province / City <span class="text-[#781D2B]">*</span>
                </label>
                <select
                  v-model="infoForm.high_school_province_city"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option v-for="prov in CAMBODIA_PROVINCES" :key="prov" :value="prov">
                    {{ prov }}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <!-- Secondary School -->
          <div class="space-y-3 pt-2 border-t border-[#F3F4F6]">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#6B7280]">
              Secondary School Information (Optional)
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Secondary School Name
                </label>
                <input
                  v-model="infoForm.secondary_school_name"
                  type="text"
                  placeholder="Optional"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Graduation Year
                </label>
                <input
                  v-model="infoForm.secondary_school_graduation_year"
                  type="text"
                  placeholder="e.g. 2023"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Province / City
                </label>
                <select
                  v-model="infoForm.secondary_school_province_city"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option value="">Select province</option>
                  <option v-for="prov in CAMBODIA_PROVINCES" :key="prov" :value="prov">
                    {{ prov }}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <!-- Primary School -->
          <div class="space-y-3 pt-2 border-t border-[#F3F4F6]">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#6B7280]">
              Primary School Information (Optional)
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Primary School Name
                </label>
                <input
                  v-model="infoForm.primary_school_name"
                  type="text"
                  placeholder="Optional"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Graduation Year
                </label>
                <input
                  v-model="infoForm.primary_school_graduation_year"
                  type="text"
                  placeholder="e.g. 2020"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Province / City
                </label>
                <select
                  v-model="infoForm.primary_school_province_city"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option value="">Select province</option>
                  <option v-for="prov in CAMBODIA_PROVINCES" :key="prov" :value="prov">
                    {{ prov }}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <!-- BacII Information -->
          <div class="space-y-3 pt-2 border-t border-[#F3F4F6]">
            <p class="text-[12px] font-bold uppercase tracking-wider text-[#781D2B]">
              BacII Examination Information
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  BacII Grade <span class="text-[#781D2B]">*</span>
                </label>
                <select
                  v-model="infoForm.bacll_grade"
                  class="w-full h-12 px-3 rounded-xl border border-[#D1D5DB] text-[14.5px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option v-for="gr in BACII_GRADES" :key="gr" :value="gr">{{ gr }}</option>
                </select>
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  BacII Year <span class="text-[#781D2B]">*</span>
                </label>
                <select
                  v-model="infoForm.bacll_year"
                  class="w-full h-12 px-3 rounded-xl border border-[#D1D5DB] text-[14.5px] bg-white focus:outline-none focus:border-[#781D2B]"
                >
                  <option v-for="yr in GRADUATION_YEARS" :key="yr" :value="yr">{{ yr }}</option>
                </select>
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Examination Place <span class="text-[#781D2B]">*</span>
                </label>
                <input
                  v-model="infoForm.examination_place"
                  type="text"
                  placeholder="e.g. Preah Sisowath Center"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Examination Date
                </label>
                <input
                  v-model="infoForm.examination_date"
                  type="date"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>

              <div>
                <label class="block text-[12.5px] font-semibold text-[#374151] mb-1.5">
                  Certificate Number
                </label>
                <input
                  v-model="infoForm.certificate_number"
                  type="text"
                  placeholder="Optional"
                  class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
                />
              </div>
            </div>
          </div>

          <div class="pt-1 flex justify-end">
            <button
              type="button"
              :disabled="isSaving"
              class="text-[13px] font-semibold text-[#781D2B] hover:underline cursor-pointer disabled:opacity-50"
              @click="saveStep2Info(true)"
            >
              Save draft without continuing
            </button>
          </div>
        </div>
      </section>

      <!-- ================= STEP 3: UPLOAD DOCUMENTS ================= -->
      <section v-else-if="currentStep === 3" class="space-y-3">
        <div class="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-3.5 text-[12.5px] text-[#4B5563]">
          Take a clear photo with your phone or choose a PDF/image (max 5 MB each). Items marked
          <span class="text-[#781D2B] font-bold">Required</span> must be uploaded.
        </div>

        <div
          v-for="slot in docSlots"
          :key="slot.document_type"
          class="bg-white rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-colors"
          :class="
            slot.document?.status === 'rejected' || slot.document?.status === 'needs_replacement'
              ? 'border-[#FCA5A5] bg-[#FEF2F2]/30'
              : slot.uploaded
                ? 'border-[#BBF7D0]'
                : 'border-[#E5E7EB]'
          "
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-[14px] font-bold text-[#111827]">
                {{ slotTitle(slot) }}
              </h3>
              <span
                v-if="slot.required"
                class="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#FDF2F4] text-[#781D2B]"
              >
                Required
              </span>
              <span
                v-else
                class="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280]"
              >
                Optional
              </span>
            </div>

            <p v-if="slot.uploaded && slot.document" class="text-[12.5px] text-[#166534] font-medium mt-1 truncate">
              ✓ {{ slot.document.original_name }} ({{ slot.document.formatted_file_size }}) ·
              {{ slot.document.status_label }}
            </p>
            <p v-else class="text-[12px] text-[#6B7280] mt-1">
              Accepted: {{ (slot.accepted_mimes || ['JPG', 'PNG', 'PDF']).join(', ').toUpperCase() }}
            </p>

            <p
              v-if="slot.document?.rejection_reason"
              class="text-[12px] text-[#B91C1C] font-medium mt-1"
            >
              Officer note: {{ slot.document.rejection_reason }}
            </p>
          </div>

          <label
            class="inline-flex items-center justify-center h-11 px-4 rounded-xl text-[13px] font-semibold shrink-0 cursor-pointer transition-colors"
            :class="
              slot.uploaded
                ? 'bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2937]'
                : 'bg-[#781D2B] hover:bg-[#5E1520] text-white'
            "
          >
            <input
              type="file"
              class="hidden"
              :accept="slotAcceptAttr(slot)"
              :disabled="uploadingType !== null"
              @change="handleFileUpload(slot.document_type, $event)"
            />
            <span v-if="uploadingType === slot.document_type">Uploading...</span>
            <span v-else>{{ slot.uploaded ? 'Replace File' : 'Choose Photo / File' }}</span>
          </label>
        </div>
      </section>

      <!-- ================= STEP 4: APPLICATION FEE PAYMENT ================= -->
      <section v-else-if="currentStep === 4" class="space-y-4">
        <!-- KHQR & School Account Card -->
        <div class="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
          <div class="bg-[#781D2B] text-white px-4 sm:px-6 py-4 flex items-center justify-between">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-wider text-white/80">
                Application &amp; Entrance Exam Fee
              </span>
              <p class="text-[22px] font-extrabold leading-tight mt-0.5">
                <NumberPopIn
                  :value="`$${(liveKhqr?.fee_usd ?? paymentForm.payment_amount ?? 15).toFixed(2)}`"
                  stagger-mode="decimal"
                />
                <span class="text-[13px] font-medium text-white/85">
                  USD (or <NumberPopIn :value="(liveKhqr?.fee_khr ?? Math.round((paymentForm.payment_amount || 15) * 4000)).toLocaleString()" /> KHR)
                </span>
              </p>
            </div>
            <img
              src="/images/khqr/khqr-badge.svg"
              alt="KHQR Accepted Here"
              class="h-7 w-auto object-contain rounded-md shadow-2xs"
            />
          </div>

          <div class="p-4 sm:p-6 space-y-5">
            <!-- 1. Official Bakong KHQR Card & Account Box -->
            <div>
              <label class="block text-[12.5px] font-bold text-[#374151] mb-2">
                1. Scan Bakong KHQR to Pay <span class="text-[#781D2B]">*</span>
              </label>

              <div class="rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 sm:p-5 flex flex-col md:flex-row items-center gap-6">
              <!-- Live Scannable Official Bakong KHQR Card -->
              <div class="w-full md:w-[290px] shrink-0">
                <BakongKhqrCard
                  :application-id="application.id"
                  :reference-number="application.reference_number"
                  :payment-status="application.payment_status"
                  @loaded="handleKhqrLoaded"
                  @verified="(updatedApp) => { application = updatedApp; hydrateFormsFromApplication(updatedApp); showToast('success', 'Bakong KHQR payment verified automatically!') }"
                />
              </div>

              <!-- Bank Account Details + 1-Tap Copy -->
              <div class="flex-1 text-center md:text-left min-w-0 w-full space-y-3">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA]">
                  <img
                    src="/images/khqr/khqr-logo-red.svg"
                    alt="KHQR"
                    class="h-3.5 w-auto object-contain"
                  />
                  <span class="text-[11px] font-bold text-[#B91C1C]">
                    Official Bakong Universal QR
                  </span>
                </div>

                <p class="text-[12.5px] text-[#4B5563] leading-relaxed">
                  {{ activePaymentMethodDetails.bankHint }}
                </p>

                <div class="bg-white rounded-xl border border-[#E5E7EB] p-3.5 space-y-2.5">
                  <div>
                    <span class="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      Account Name
                    </span>
                    <p class="text-[13.5px] font-bold text-[#111827] mt-0.5">
                      {{ activePaymentMethodDetails.accountTitle }}
                    </p>
                  </div>

                  <div>
                    <span class="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      Account / Bakong ID
                    </span>
                    <div class="mt-1 inline-flex items-center gap-2 bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl px-3 py-1.5 max-w-full">
                      <span class="font-mono text-[13.5px] font-bold text-[#781D2B] truncate">
                        {{ activePaymentMethodDetails.accountNumber }}
                      </span>
                      <button
                        type="button"
                        class="text-[11.5px] font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] text-[#1F2937] shrink-0 cursor-pointer"
                        @click="copyText('acct', activePaymentMethodDetails.accountNumber)"
                      >
                        {{ copiedKey === 'acct' ? 'Copied!' : 'Copy' }}
                      </button>
                    </div>
                  </div>

                  <div class="pt-2 border-t border-[#F3F4F6] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span class="text-[#6B7280]">Payment Remark / Bill Ref:</span>
                    <button
                      type="button"
                      class="font-mono font-bold text-[#111827] bg-[#F3F4F6] hover:bg-[#E5E7EB] px-2.5 py-1 rounded-lg cursor-pointer"
                      @click="copyText('ref', application.reference_number)"
                    >
                      {{ application.reference_number }}
                      <span class="text-[10.5px] font-semibold text-[#781D2B] ml-1">
                        {{ copiedKey === 'ref' ? 'Copied!' : 'Copy' }}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
            </div>

            <!-- 2. Upload Payment Slip Screenshot -->
            <div>
              <label class="block text-[12.5px] font-bold text-[#374151] mb-2">
                2. Upload Payment Slip Screenshot <span class="text-[#781D2B]">*</span>
              </label>

              <div
                class="rounded-2xl border-2 border-dashed p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                :class="
                  paymentReceipt && paymentReceipt.status !== 'rejected'
                    ? 'border-[#86EFAC] bg-[#F0FDF4]/60'
                    : 'border-[#D1D5DB] bg-white'
                "
              >
                <div class="min-w-0">
                  <p
                    v-if="paymentReceipt"
                    class="text-[13.5px] font-bold text-[#166534] truncate"
                  >
                    ✓ {{ paymentReceipt.original_name }} ({{ paymentReceipt.formatted_file_size }})
                  </p>
                  <p v-else class="text-[13.5px] font-semibold text-[#1F2937]">
                    Upload Bakong KHQR payment receipt screenshot
                  </p>
                  <p class="text-[12px] text-[#6B7280] mt-0.5">
                    JPG, PNG, or PDF up to 5 MB
                  </p>
                </div>

                <label
                  class="inline-flex items-center justify-center h-11 px-4 rounded-xl text-[13px] font-semibold shrink-0 cursor-pointer transition-colors"
                  :class="
                    paymentReceipt
                      ? 'bg-white border border-[#D1D5DB] text-[#1F2937] hover:bg-[#F9FAFB]'
                      : 'bg-[#781D2B] hover:bg-[#5E1520] text-white'
                  "
                >
                  <input
                    type="file"
                    class="hidden"
                    accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
                    :disabled="uploadingType !== null"
                    @change="handleFileUpload('payment_receipt', $event)"
                  />
                  <span v-if="uploadingType === 'payment_receipt'">Uploading slip...</span>
                  <span v-else>{{ paymentReceipt ? 'Replace Slip' : 'Upload Payment Slip' }}</span>
                </label>
              </div>
            </div>

            <!-- 3. Transaction Reference ID -->
            <div>
              <label
                for="payment-trx-id"
                class="block text-[12.5px] font-bold text-[#374151] mb-1.5"
              >
                3. Bakong Transaction / Reference ID <span class="text-[#781D2B]">*</span>
              </label>
              <input
                id="payment-trx-id"
                v-model="paymentForm.payment_reference"
                type="text"
                placeholder="e.g. 948271635 (shown on your payment receipt)"
                class="w-full h-12 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] bg-white focus:outline-none focus:border-[#781D2B]"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- ================= STEP 5: REVIEW & SUBMIT ================= -->
      <section v-else-if="currentStep === 5" class="space-y-4">
        <div class="bg-white rounded-2xl border border-[#E5E7EB] divide-y divide-[#F3F4F6]">
          <!-- 1. Program Summary -->
          <div class="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                1. Selected Program
              </span>
              <p class="text-[14.5px] font-bold text-[#111827] mt-0.5">
                {{ selectedMajorObj?.name || application.major?.name || 'Not selected' }}
              </p>
              <p class="text-[12.5px] text-[#4B5563]">
                {{ selectedFacultyObj?.name || application.faculty?.name || '—' }} ·
                {{ programForm.degree_level }} · {{ programForm.study_mode }}
              </p>
            </div>
            <button
              type="button"
              class="text-[12.5px] font-bold text-[#781D2B] hover:underline shrink-0 cursor-pointer"
              @click="goToStep(1)"
            >
              Edit
            </button>
          </div>

          <!-- 2. Applicant Summary -->
          <div class="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                2. Applicant &amp; High School
              </span>
              <p class="text-[14.5px] font-bold text-[#111827] mt-0.5">
                {{ combinedKhmerFullName || '—' }} ({{ combinedEnglishFullName || '—' }})
              </p>
              <p class="text-[12.5px] text-[#4B5563]">
                {{ infoForm.gender }} · DOB: {{ infoForm.date_of_birth || '—' }} · Phone:
                {{ infoForm.phone || '—' }}
              </p>
              <p class="text-[12.5px] text-[#4B5563]">
                {{ infoForm.high_school_name_khmer || '—' }} ({{ infoForm.high_school_graduation_year }} ·
                BacII {{ infoForm.bacll_year }} - {{ infoForm.bacll_grade }})
              </p>
            </div>
            <button
              type="button"
              class="text-[12.5px] font-bold text-[#781D2B] hover:underline shrink-0 cursor-pointer"
              @click="goToStep(2)"
            >
              Edit
            </button>
          </div>

          <!-- 3. Documents Summary -->
          <div class="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                3. Supporting Documents
              </span>
              <p class="text-[14px] font-bold text-[#111827] mt-0.5">
                <NumberPopIn :value="application.progress?.uploaded_required_documents_count ?? 0" /> /
                <NumberPopIn :value="application.progress?.required_documents_count ?? 3" /> Required Documents Uploaded
              </p>
            </div>
            <button
              type="button"
              class="text-[12.5px] font-bold text-[#781D2B] hover:underline shrink-0 cursor-pointer"
              @click="goToStep(3)"
            >
              Edit
            </button>
          </div>

          <!-- 4. Payment Summary -->
          <div class="p-4 sm:p-5 flex items-start justify-between gap-3">
            <div class="min-w-0">
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                4. Application Fee Payment
              </span>
              <p class="text-[14px] font-bold text-[#111827] mt-0.5">
                $15.00 USD · {{ paymentMethodLabel(paymentForm.payment_method) }}
              </p>
              <p class="text-[12.5px] text-[#4B5563]">
                Ref ID: {{ paymentForm.payment_reference || 'Not entered' }} ·
                {{ paymentReceipt ? `Slip: ${paymentReceipt.original_name}` : 'No slip uploaded' }}
              </p>
            </div>
            <button
              type="button"
              class="text-[12.5px] font-bold text-[#781D2B] hover:underline shrink-0 cursor-pointer"
              @click="goToStep(4)"
            >
              Edit
            </button>
          </div>
        </div>

        <!-- Declaration Box -->
        <label
          class="bg-white rounded-2xl border border-[#E5E7EB] p-4 flex items-start gap-3 cursor-pointer select-none"
        >
          <CheckboxCheck
            v-model="declarationAccepted"
            size="lg"
            class="mt-0.5"
          />
          <span class="text-[13px] text-[#374151] leading-relaxed">
            I confirm that all my information, uploaded documents, and application fee payment slip
            are true and accurate.
          </span>
        </label>
      </section>

      <!-- Sticky Mobile Bottom Action Bar -->
      <div
        class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-[#E5E7EB] px-4 py-3 sm:static sm:bg-transparent sm:border-0 sm:px-0 sm:pt-5"
      >
        <div class="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <button
            v-if="currentStep > 1"
            type="button"
            :disabled="isSaving"
            class="h-12 px-5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] text-[#374151] font-semibold text-[14px] cursor-pointer disabled:opacity-50"
            @click="goToStep((currentStep - 1) as WizardStep)"
          >
            ← Back
          </button>
          <div v-else></div>

          <button
            v-if="currentStep === 1"
            type="button"
            :disabled="isSaving"
            class="flex-1 sm:flex-none sm:min-w-[200px] h-12 px-6 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[14.5px] cursor-pointer disabled:opacity-60"
            @click="saveStep1Program(true)"
          >
            {{ isSaving ? 'Saving...' : 'Save & Next →' }}
          </button>

          <button
            v-else-if="currentStep === 2"
            type="button"
            :disabled="isSaving"
            class="flex-1 sm:flex-none sm:min-w-[200px] h-12 px-6 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[14.5px] cursor-pointer disabled:opacity-60"
            @click="saveStep2Info(false)"
          >
            {{ isSaving ? 'Saving...' : 'Save & Next →' }}
          </button>

          <button
            v-else-if="currentStep === 3"
            type="button"
            :disabled="uploadingType !== null"
            class="flex-1 sm:flex-none sm:min-w-[200px] h-12 px-6 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[14.5px] cursor-pointer disabled:opacity-60"
            @click="proceedFromStep3"
          >
            Next: Payment →
          </button>

          <button
            v-else-if="currentStep === 4"
            type="button"
            :disabled="isSaving || uploadingType !== null"
            class="flex-1 sm:flex-none sm:min-w-[200px] h-12 px-6 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[14.5px] cursor-pointer disabled:opacity-60"
            @click="saveStep4Payment(true)"
          >
            {{ isSaving ? 'Saving...' : 'Next: Review →' }}
          </button>

          <button
            v-else
            type="button"
            :disabled="isSaving"
            class="flex-1 sm:flex-none sm:min-w-[220px] h-12 px-6 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-bold text-[15px] cursor-pointer disabled:opacity-60 shadow-xs"
            @click="handleFinalSubmit"
          >
            {{
              isSaving
                ? 'Submitting...'
                : application.status === 'need_correction'
                  ? 'Resubmit Application ✓'
                  : 'Submit Application ✓'
            }}
          </button>
        </div>
      </div>
    </template>

    <!-- ===================================================================== -->
    <!-- MODE 2: SUBMITTED STATUS TRACKER & OFFICIAL EXAM CODE / EXAM PASS     -->
    <!-- ===================================================================== -->
    <template v-else-if="!isLoading && !loadError && application">
      <div class="space-y-4">
        <!-- A. APPROVED: OFFICIAL EXAM CODE & EXAM PASS CARD -->
        <section
          v-if="application.status === 'approved'"
          id="printable-exam-pass"
          class="bg-white rounded-2xl border-2 border-[#16A34A] overflow-hidden shadow-sm"
        >
          <div class="bg-[#15803D] text-white px-5 py-4 flex items-center justify-between gap-3">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-widest text-white/85">
                Application Approved · Official Exam Pass
              </span>
              <h1 class="text-[19px] sm:text-[21px] font-extrabold leading-tight mt-0.5">
                Ready for Entrance Examination
              </h1>
            </div>
            <span class="px-3 py-1 rounded-full bg-white text-[#15803D] text-[12px] font-extrabold shrink-0">
              APPROVED
            </span>
          </div>

          <div class="p-5 sm:p-6 space-y-5">
            <!-- Giant Exam Code Box -->
            <div class="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 text-center">
              <span class="block text-[11.5px] font-bold uppercase tracking-wider text-[#166534]">
                Your Official Exam Candidate Code
              </span>
              <div class="mt-1.5 flex items-center justify-center gap-2.5 flex-wrap">
                <span class="font-mono text-[26px] sm:text-[30px] font-black tracking-wider text-[#111827]">
                  {{ application.exam_code || examData?.exam_code || application.reference_number }}
                </span>
                <button
                  type="button"
                  class="print:hidden px-3 py-1.5 rounded-lg bg-white border border-[#86EFAC] text-[12px] font-bold text-[#166534] hover:bg-[#DCFCE7] cursor-pointer"
                  @click="
                    copyText(
                      'examCode',
                      application.exam_code || examData?.exam_code || application.reference_number,
                    )
                  "
                >
                  {{ copiedKey === 'examCode' ? 'Copied!' : 'Copy Code' }}
                </button>
              </div>
              <p class="text-[12px] text-[#15803D] mt-1">
                Show this Exam Code and your National ID when arriving at the exam room.
              </p>
            </div>

            <!-- When & Where to Take Exam Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="p-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                <span class="text-[11px] font-bold uppercase text-[#6B7280]">Exam Date</span>
                <p class="text-[15px] font-bold text-[#111827] mt-0.5">
                  {{ examData?.schedule?.exam_date || 'To Be Announced' }}
                </p>
                <p class="text-[12.5px] text-[#4B5563]">
                  {{
                    examData?.schedule
                      ? `${examData.schedule.start_time} – ${examData.schedule.end_time}`
                      : 'Check notifications for time'
                  }}
                </p>
              </div>

              <div class="p-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB]">
                <span class="text-[11px] font-bold uppercase text-[#6B7280]">Room &amp; Seat</span>
                <p class="text-[15px] font-bold text-[#781D2B] mt-0.5">
                  {{
                    examData?.schedule
                      ? `${examData.schedule.room_number} · Seat ${examData.schedule.seat_number}`
                      : 'Room assignment pending'
                  }}
                </p>
                <p class="text-[12.5px] text-[#4B5563]">
                  {{
                    examData?.schedule
                      ? `${examData.schedule.center_name} (${examData.schedule.building})`
                      : 'Main Campus Examination Center'
                  }}
                </p>
              </div>
            </div>

            <!-- Candidate & Program Details on Pass -->
            <div class="rounded-xl border border-[#E5E7EB] p-3.5 grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <span class="text-[11px] text-[#6B7280] block">Candidate Name</span>
                <strong class="text-[#111827]">
                  {{ application.personal_info?.full_name_khmer || '' }}
                  {{ application.personal_info?.full_name_english || authUser?.name }}
                </strong>
              </div>
              <div>
                <span class="text-[11px] text-[#6B7280] block">Application Ref</span>
                <strong class="text-[#111827] font-mono">{{ application.reference_number }}</strong>
              </div>
              <div class="col-span-2">
                <span class="text-[11px] text-[#6B7280] block">Program</span>
                <strong class="text-[#111827]">
                  {{ application.major?.name || '—' }} ({{ application.faculty?.name || '—' }})
                </strong>
              </div>
            </div>

            <!-- Print / Save PDF Button -->
            <div class="print:hidden flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                class="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#781D2B] hover:bg-[#5E1520] text-white font-semibold text-[13.5px] cursor-pointer"
                @click="handlePrintExamPass"
              >
                Save / Print Exam Pass (PDF)
              </button>
              <span class="text-[12px] text-[#6B7280]">
                Payment Status: <strong class="text-[#166534]">Verified ($15.00)</strong>
              </span>
            </div>
          </div>
        </section>

        <!-- PUBLISHED EXAM RESULTS (If published after taking exam) -->
        <section
          v-if="examResult?.results_available"
          class="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 space-y-3"
        >
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-[16px] font-bold text-[#111827]">Official Entrance Exam Result</h2>
            <span
              class="px-3 py-1 rounded-full text-[12px] font-bold"
              :class="
                examResult.result_status === 'accepted'
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : 'bg-[#FEE2E2] text-[#991B1B]'
              "
            >
              {{ examResult.result_status_label }}
            </span>
          </div>
          <p v-if="examResult.summary" class="text-[14px] text-[#374151]">
            Total Score:
            <strong>
              <NumberPopIn :value="examResult.summary.total_score" stagger-mode="decimal" /> /
              <NumberPopIn :value="examResult.summary.max_total_score" stagger-mode="decimal" />
            </strong>
            (<NumberPopIn :value="`${examResult.summary.percentage}%`" stagger-mode="decimal" /> · Grade
            <strong>{{ examResult.summary.overall_grade }}</strong>)
          </p>
        </section>

        <!-- B. SUBMITTED / UNDER REVIEW / REJECTED TRACKER -->
        <section
          v-if="application.status !== 'approved'"
          class="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 space-y-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span class="text-[11.5px] font-bold uppercase tracking-wider text-[#781D2B]">
                {{ application.academic_year }} Intake
              </span>
              <h1 class="text-[20px] font-bold text-[#111827] mt-0.5">
                {{
                  application.status === 'rejected'
                    ? 'Application Not Approved'
                    : 'Application Received — Under Review'
                }}
              </h1>
              <p class="text-[13.5px] text-[#4B5563] mt-1">
                {{
                  application.status === 'rejected'
                    ? application.officer_feedback ||
                      'Your application was not approved for this intake. Please contact Admissions for assistance.'
                    : 'Our Admission Staff is verifying your information and payment slip. Once approved, your Exam Code and exam date will appear here automatically.'
                }}
              </p>
            </div>

            <span
              class="px-3 py-1 rounded-full text-[12px] font-bold shrink-0"
              :class="
                application.status === 'rejected'
                  ? 'bg-[#FEE2E2] text-[#991B1B]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              "
            >
              {{ application.status_label }}
            </span>
          </div>

          <!-- Reference & Payment Pill Box -->
          <div class="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="text-[11px] font-semibold text-[#6B7280] block">Application Reference</span>
              <div class="flex items-center gap-2 mt-0.5">
                <span class="font-mono text-[15px] font-bold text-[#111827]">
                  {{ application.reference_number }}
                </span>
                <button
                  type="button"
                  class="text-[11.5px] font-bold px-2 py-0.5 rounded bg-white border border-[#D1D5DB] text-[#374151] cursor-pointer"
                  @click="copyText('ref', application.reference_number)"
                >
                  {{ copiedKey === 'ref' ? 'Copied!' : 'Copy' }}
                </button>
              </div>
            </div>

            <div class="text-left sm:text-right">
              <span class="text-[11px] font-semibold text-[#6B7280] block">Fee Payment ($15.00)</span>
              <span
                class="text-[13px] font-bold"
                :class="
                  application.payment_status === 'verified'
                    ? 'text-[#166534]'
                    : 'text-[#B45309]'
                "
              >
                {{
                  application.payment_status === 'verified'
                    ? 'Payment Verified ✓'
                    : `Slip Submitted (${application.payment_reference || 'Pending'})`
                }}
              </span>
            </div>
          </div>

          <!-- Simple 3-Step Visual Progress -->
          <div v-if="application.status !== 'rejected'" class="space-y-3 pt-1">
            <div class="flex items-start gap-3">
              <span class="w-6 h-6 rounded-full bg-[#16A34A] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                ✓
              </span>
              <div>
                <p class="text-[13.5px] font-bold text-[#111827]">1. Form &amp; Fee Payment Sent</p>
                <p class="text-[12.5px] text-[#6B7280]">
                  Submitted for {{ application.major?.name || 'selected program' }}
                </p>
              </div>
            </div>

            <div class="flex items-start gap-3">
              <span class="w-6 h-6 rounded-full bg-[#D97706] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <p class="text-[13.5px] font-bold text-[#111827]">2. Staff Document &amp; Payment Check</p>
                <p class="text-[12.5px] text-[#6B7280]">
                  Admission Staff reviews your documents and KHQR payment slip.
                </p>
              </div>
            </div>

            <div class="flex items-start gap-3 opacity-65">
              <span class="w-6 h-6 rounded-full bg-[#E5E7EB] text-[#4B5563] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div>
                <p class="text-[13.5px] font-bold text-[#111827]">3. Receive Exam Code &amp; Exam Schedule</p>
                <p class="text-[12.5px] text-[#6B7280]">
                  Your Exam Candidate Code, Date, Time, and Room will appear here automatically.
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Collapsible Submitted Application Details -->
        <AccordionPanel
          :open="showSubmittedDetails"
          panel-id="submitted-application-details-panel"
          content-class="px-5 pb-5 pt-3 border-t border-[#F3F4F6] space-y-2.5 text-[13px] text-[#4B5563]"
          class="print:hidden bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden"
        >
          <template #trigger="{ open }">
            <button
              type="button"
              :aria-expanded="open"
              aria-controls="submitted-application-details-panel"
              class="w-full px-5 py-3.5 flex items-center justify-between text-[13.5px] font-bold text-[#374151] hover:bg-[#F9FAFB] transition-colors cursor-pointer"
              @click="showSubmittedDetails = !showSubmittedDetails"
            >
              <span>View My Submitted Information</span>
              <span class="t-acc-chevron text-[#6B7280]" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m6 9 6 6 6-6" vector-effect="non-scaling-stroke" />
                </svg>
              </span>
            </button>
          </template>

          <p>
            <strong class="text-[#111827]">Program:</strong>
            {{ application.major?.name || '—' }} ({{ application.faculty?.name || '—' }})
          </p>
          <p>
            <strong class="text-[#111827]">Applicant:</strong>
            {{ application.personal_info?.full_name_khmer || '—' }} /
            {{ application.personal_info?.full_name_english || '—' }}
          </p>
          <p>
            <strong class="text-[#111827]">Phone &amp; Email:</strong>
            {{ application.personal_info?.phone || '—' }} ·
            {{ application.personal_info?.email || authUser?.email }}
          </p>
          <p>
            <strong class="text-[#111827]">High School:</strong>
            {{ application.academic_background?.high_school_name_khmer || '—' }} ({{
              application.academic_background?.high_school_graduation_year || '—'
            }})
          </p>
          <p>
            <strong class="text-[#111827]">Payment Reference:</strong>
            {{ paymentMethodLabel(application.payment_method) }} ·
            {{ application.payment_reference || '—' }}
          </p>
        </AccordionPanel>
      </div>
    </template>
  </main>
</template>

<style scoped>
@media print {
  main {
    padding: 0 !important;
    max-width: 100% !important;
  }
}
</style>
