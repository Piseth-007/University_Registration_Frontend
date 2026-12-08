<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import DashboardFooter from '../components/dashboard/DashboardFooter.vue'
import OfficerSidebar from '../components/officer-dashboard/OfficerSidebar.vue'
import OfficerTopNav from '../components/officer-dashboard/OfficerTopNav.vue'
import {
  officerDropdownNotifications,
  officerProfileSummary,
  officerSidebarItems,
} from '../data/officerDashboardData'
import { createInitialManagedApplications } from '../data/officerApplicationManagementData'
import { logoutStudentSession, navigateTo, useRoute } from '../router'
import { ApiError } from '../services/api'
import {
  createAdminUserApi,
  fetchAdminAuditLogsApi,
  fetchAdminSettingsApi,
  fetchAdminUsersApi,
  updateAdminSettingsApi,
} from '../services/adminPanelService'
import {
  fetchAdminApplicationsApi,
  type ApiAdminApplication,
} from '../services/officerApplicationService'
import {
  createFacultyApi,
  createMajorApi,
  deleteFacultyApi,
  deleteMajorApi,
  fetchFacultiesApi,
  fetchMajorsApi,
  type ApiFaculty,
  type ApiMajor,
} from '../services/programService'
import { authUser, userInitials } from '../stores/auth'
import type {
  OfficerNavId,
  OfficerNotificationDropdownItem,
} from '../types/admissions'

const { path } = useRoute()

function getSectionFromPath(currentPath: string): OfficerNavId {
  if (currentPath === '/admin/programs') return 'admin-programs'
  if (currentPath === '/admin/users') return 'admin-users'
  if (currentPath === '/admin/settings') return 'admin-settings'
  if (currentPath === '/admin/audit') return 'admin-audit'
  return 'reports'
}

const activeSidebarId = ref<OfficerNavId>(getSectionFromPath(path.value))
const mobileSidebarOpen = ref(false)
const globalSearchQuery = ref('')
const notificationDropdownOpen = ref(false)
const profileDropdownOpen = ref(false)
const notifications = ref<OfficerNotificationDropdownItem[]>(
  officerDropdownNotifications.map((n) => ({ ...n })),
)

watch(path, (nextPath) => {
  activeSidebarId.value = getSectionFromPath(nextPath)
})

const activeSectionLabel = computed(() => {
  switch (activeSidebarId.value) {
    case 'admin-programs':
      return 'Faculties & Majors'
    case 'admin-users':
      return 'Staff & Student Users'
    case 'reports':
      return 'University Reports'
    case 'admin-settings':
      return 'Intake & Publishing'
    case 'admin-audit':
      return 'Audit Logs'
    default:
      return 'System Administration'
  }
})

// --- 0. Whole-University Applications Data (All Faculties for Admin) ---
const allApplications = ref(createInitialManagedApplications())
const adminAppFacultyFilter = ref('All Faculties')
const adminAppStatusFilter = ref('All Statuses')
const adminAppSearch = ref('')

const uniqueAppFaculties = computed(() => {
  const set = new Set(allApplications.value.map((a) => a.faculty))
  return ['All Faculties', ...Array.from(set).sort()]
})

const filteredAllApplications = computed(() => {
  const q = (adminAppSearch.value.trim() || globalSearchQuery.value.trim()).toLowerCase()
  return allApplications.value.filter((app) => {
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
    return matchFac && matchStatus && matchQuery
  })
})

const universityStats = computed(() => {
  const list = allApplications.value
  const total = list.length
  const pending = list.filter(
    (a) => a.status === 'Submitted' || a.status === 'Under Review',
  ).length
  const correction = list.filter((a) => a.status === 'Need Correction').length
  const approved = list.filter((a) => a.status === 'Approved').length
  const rejected = list.filter((a) => a.status === 'Rejected').length
  const approvalRate = total > 0 ? Math.round((approved / total) * 1000) / 10 : 0
  return { total, pending, correction, approved, rejected, approvalRate }
})

const facultyDistribution = computed(() => {
  const map = new Map<
    string,
    { total: number; approved: number; pending: number; correction: number; rejected: number }
  >()
  for (const app of allApplications.value) {
    const entry = map.get(app.faculty) ?? {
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
    .map(([faculty, counts]) => ({
      faculty,
      shortName: faculty.replace(/^Faculty of\s+/i, ''),
      ...counts,
    }))
    .sort((a, b) => b.total - a.total)
  const max = Math.max(1, ...items.map((i) => i.total))
  return items.map((i) => ({ ...i, max }))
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

const universityMonthlyTrend = [
  { month: 'Jun', total: 140 },
  { month: 'Jul', total: 225 },
  { month: 'Aug', total: 310 },
  { month: 'Sep', total: 420 },
  { month: 'Oct', total: 515 },
  { month: 'Nov', total: 640 },
]

const monthlyChartPoints = computed(() => {
  const maxVal = Math.max(1, ...universityMonthlyTrend.map((m) => m.total))
  return universityMonthlyTrend.map((item, index) => {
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

// --- 1. Live Faculties & Majors Catalog (Connected to Backend API) ---
const faculties = ref<ApiFaculty[]>([])
const majors = ref<ApiMajor[]>([])
const isLoadingCatalog = ref(false)
const catalogError = ref('')
const catalogSuccess = ref('')

const facultyForm = reactive({
  name: '',
  short_name: '',
  description: '',
})

const majorForm = reactive({
  faculty_id: 0,
  name: '',
  degree_level: "Bachelor's Degree",
  study_mode: 'Full-Time',
  duration: '4 Years / 8 Semesters',
  summary: '',
})

async function loadCatalog(force = false) {
  isLoadingCatalog.value = true
  catalogError.value = ''
  try {
    const [facRes, majRes] = await Promise.all([
      fetchFacultiesApi(undefined, force),
      fetchMajorsApi(undefined, force),
    ])
    faculties.value = facRes.data
    majors.value = majRes.data
    if (!majorForm.faculty_id && faculties.value[0]) {
      majorForm.faculty_id = faculties.value[0].id
    }
  } catch (error) {
    catalogError.value =
      error instanceof ApiError
        ? error.message
        : 'Unable to load faculties and majors from API.'
  } finally {
    isLoadingCatalog.value = false
  }
}

async function handleCreateFaculty() {
  if (!facultyForm.name.trim() || !facultyForm.short_name.trim()) {
    catalogError.value = 'Faculty name and short name are required.'
    return
  }
  catalogError.value = ''
  catalogSuccess.value = ''
  try {
    await createFacultyApi({
      name: facultyForm.name.trim(),
      short_name: facultyForm.short_name.trim(),
      description: facultyForm.description.trim() || undefined,
    })
    facultyForm.name = ''
    facultyForm.short_name = ''
    facultyForm.description = ''
    catalogSuccess.value = 'Faculty created successfully.'
    await loadCatalog(true)
  } catch (error) {
    catalogError.value =
      error instanceof ApiError ? error.message : 'Failed to create faculty.'
  }
}

async function handleDeleteFaculty(id: number) {
  catalogError.value = ''
  catalogSuccess.value = ''
  try {
    await deleteFacultyApi(id)
    catalogSuccess.value = 'Faculty deleted.'
    await loadCatalog(true)
  } catch (error) {
    catalogError.value =
      error instanceof ApiError ? error.message : 'Failed to delete faculty.'
  }
}

async function handleCreateMajor() {
  if (!majorForm.faculty_id || !majorForm.name.trim()) {
    catalogError.value = 'Please select a faculty and enter a major name.'
    return
  }
  catalogError.value = ''
  catalogSuccess.value = ''
  try {
    await createMajorApi({
      faculty_id: majorForm.faculty_id,
      name: majorForm.name.trim(),
      degree_level: majorForm.degree_level,
      study_mode: majorForm.study_mode,
      duration: majorForm.duration.trim() || undefined,
      summary: majorForm.summary.trim() || undefined,
    })
    majorForm.name = ''
    majorForm.summary = ''
    catalogSuccess.value = 'Major created successfully.'
    await loadCatalog(true)
  } catch (error) {
    catalogError.value =
      error instanceof ApiError ? error.message : 'Failed to create major.'
  }
}

async function handleDeleteMajor(id: number) {
  catalogError.value = ''
  catalogSuccess.value = ''
  try {
    await deleteMajorApi(id)
    catalogSuccess.value = 'Major deleted.'
    await loadCatalog(true)
  } catch (error) {
    catalogError.value =
      error instanceof ApiError ? error.message : 'Failed to delete major.'
  }
}

// --- 2. Staff & Student Directory (Moved from Staff Portal) ---
const staffOfficers = ref([
  {
    id: 'OFF-2026-018',
    name: 'Sokha Meas',
    email: 'sokha.meas@rupp.edu.kh',
    assignedFaculty: 'Faculty of Engineering',
    pendingQueue: 42,
    reviewedThisWeek: 68,
    active: true,
  },
  {
    id: 'OFF-2026-021',
    name: 'Dara Pich',
    email: 'dara.pich@rupp.edu.kh',
    assignedFaculty: 'Faculty of Information Technology',
    pendingQueue: 35,
    reviewedThisWeek: 74,
    active: true,
  },
  {
    id: 'OFF-2026-024',
    name: 'Sreypov Keo',
    email: 'sreypov.keo@rupp.edu.kh',
    assignedFaculty: 'Faculty of Science',
    pendingQueue: 19,
    reviewedThisWeek: 51,
    active: true,
  },
])

const newStaff = reactive({
  name: '',
  email: '',
  assignedFaculty: 'Faculty of Engineering',
})

async function handleAddStaff() {
  if (!newStaff.name.trim() || !newStaff.email.trim()) return

  const matchedFaculty = faculties.value.find(
    (f) => f.name.toLowerCase() === newStaff.assignedFaculty.toLowerCase(),
  )

  try {
    const res = await createAdminUserApi({
      name: newStaff.name.trim(),
      email: newStaff.email.trim(),
      password: 'StaffPassword123!',
      role: 'staff',
      faculty_id: matchedFaculty?.id ?? null,
    })
    staffOfficers.value.unshift({
      id: `OFF-${res.data.id}`,
      name: res.data.name,
      email: res.data.email,
      assignedFaculty: res.data.faculty?.name || newStaff.assignedFaculty,
      pendingQueue: 0,
      reviewedThisWeek: 0,
      active: true,
    })
    newStaff.name = ''
    newStaff.email = ''
    void loadAuditLogs()
  } catch (error) {
    catalogError.value =
      error instanceof ApiError ? error.message : 'Failed to create staff account.'
  }
}

// --- 3. Intake & Result Publishing Settings ---
const intakeSettings = reactive({
  academicYear: '2026-2027',
  intakeName: 'First Intake',
  registrationOpen: true,
  applicationDeadline: '2026-09-15',
  examSchedulePublished: true,
  resultsPublished: false,
})

const settingsSavedToast = ref('')

async function saveIntakeSettings() {
  try {
    await updateAdminSettingsApi({
      active_academic_year: intakeSettings.academicYear,
      intake_name: intakeSettings.intakeName,
      applications_open: intakeSettings.registrationOpen,
      application_deadline: intakeSettings.applicationDeadline || null,
      results_publicly_visible: intakeSettings.resultsPublished,
    })
    settingsSavedToast.value = 'Intake & publishing settings saved.'
    void loadAuditLogs()
  } catch (error) {
    settingsSavedToast.value =
      error instanceof ApiError ? error.message : 'Unable to save settings.'
  }
  setTimeout(() => {
    settingsSavedToast.value = ''
  }, 3000)
}

// --- 4. Audit Logs ---
const auditLogs = ref([
  {
    time: '2026-12-07 14:22',
    actor: 'Sokha Meas (staff)',
    action: 'Approved Application',
    target: 'APP-2026-0142',
    note: 'All BacII & National ID documents verified.',
  },
  {
    time: '2026-12-07 13:50',
    actor: 'System Admin (admin)',
    action: 'Reassigned Queue',
    target: '12 Engineering Applications',
    note: 'Rebalanced workload to Officer OFF-2026-018.',
  },
  {
    time: '2026-12-07 11:15',
    actor: 'Dara Pich (staff)',
    action: 'Requested Correction',
    target: 'APP-2026-0198',
    note: 'Blurry National ID image — re-upload requested.',
  },
  {
    time: '2026-12-06 16:40',
    actor: 'System Admin (admin)',
    action: 'Updated Catalog',
    target: 'Faculty of Information Technology',
    note: 'Activated Bachelor of IT in Software Development.',
  },
])

function handleSelectModule(id: OfficerNavId) {
  if (id === 'dashboard') {
    navigateTo('/officer-dashboard')
    return
  }
  if (id === 'applications') {
    navigateTo('/officer-applications')
    return
  }
  activeSidebarId.value = id
}

async function loadAuditLogs() {
  try {
    const res = await fetchAdminAuditLogsApi({ per_page: 50 })
    if (res.data.length > 0) {
      auditLogs.value = res.data.map((log) => ({
        time: log.created_at
          ? new Date(log.created_at).toLocaleString(undefined, {
              dateStyle: 'short',
              timeStyle: 'short',
            })
          : '—',
        actor: log.actor ? `${log.actor.name} (${log.actor.email})` : 'System',
        action: log.action,
        target: log.target_type
          ? `${log.target_type}${log.target_id ? ` #${log.target_id}` : ''}`
          : 'System',
        note: log.description,
      }))
    }
  } catch {
    // Keep fallback sample logs if backend is unreachable
  }
}

async function loadAdminData() {
  try {
    const [usersRes, settingsRes, appsRes] = await Promise.all([
      fetchAdminUsersApi({ role: 'staff', per_page: 50 }),
      fetchAdminSettingsApi(),
      fetchAdminApplicationsApi({ per_page: 100 }),
    ])

    if (usersRes.data.length > 0) {
      staffOfficers.value = usersRes.data.map((u) => ({
        id: `OFF-${u.id}`,
        name: u.name,
        email: u.email,
        assignedFaculty: u.faculty?.name || 'All Faculties',
        pendingQueue: 0,
        reviewedThisWeek: 0,
        active: true,
      }))
    }

    intakeSettings.academicYear = settingsRes.data.active_academic_year
    intakeSettings.intakeName = settingsRes.data.intake_name
    intakeSettings.registrationOpen = settingsRes.data.applications_open
    intakeSettings.applicationDeadline = settingsRes.data.application_deadline || ''
    intakeSettings.resultsPublished = settingsRes.data.results_publicly_visible

    if (appsRes.data.length > 0) {
      allApplications.value = appsRes.data.map((app: ApiAdminApplication) => {
        const personal = app.personal_info as {
          full_name_english?: string
          full_name_khmer?: string
          phone?: string
          gender?: string
          date_of_birth?: string
          current_address?: string
        } | null
        const academic = app.academic_background as {
          high_school_name?: string
          graduation_year?: string | number
          bacii_grade?: string
        } | null
        const submittedDate = app.submitted_at || app.created_at
        const mappedStatus =
          app.status === 'under_review'
            ? 'Under Review'
            : app.status === 'need_correction'
              ? 'Need Correction'
              : app.status === 'approved'
                ? 'Approved'
                : app.status === 'rejected'
                  ? 'Rejected'
                  : 'Submitted'

        return {
          id: String(app.id),
          applicationId: app.reference_number,
          studentName: personal?.full_name_english || app.user?.name || 'Applicant',
          studentNameKhmer: personal?.full_name_khmer || '',
          gender: personal?.gender === 'Female' ? 'Female' : 'Male',
          dateOfBirth: personal?.date_of_birth || '—',
          email: app.user?.email || '',
          phoneNumber: personal?.phone || '—',
          address: personal?.current_address || '—',
          previousSchool: academic?.high_school_name || '—',
          graduationYear: academic?.graduation_year ? String(academic.graduation_year) : '—',
          previousQualification: 'High School Diploma (BacII)',
          gpaOrGrade: academic?.bacii_grade || '—',
          academicYear: app.academic_year,
          faculty: app.faculty?.name || 'Unassigned',
          major: app.major?.name || 'Unassigned',
          submissionDate: submittedDate ? new Date(submittedDate).toLocaleDateString() : 'Draft',
          submissionSortKey: submittedDate || '',
          status: mappedStatus,
          assignedOfficer: app.reviewer?.name || 'Unassigned',
          submittedDocuments: [],
          applicationHistory: [],
        }
      })
    }
  } catch {
    // Keep fallback sample admin panel data when backend is unreachable
  }
}

onMounted(() => {
  void loadCatalog()
  void loadAdminData()
  void loadAuditLogs()
})
</script>

<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#252525] flex flex-col lg:flex-row">
    <OfficerSidebar
      :items="officerSidebarItems"
      :active-id="activeSidebarId"
      :mobile-open="mobileSidebarOpen"
      :officer-id="authUser?.role?.name === 'admin' ? 'ADMIN-001' : officerProfileSummary.officerId"
      @select="handleSelectModule"
      @close-mobile="mobileSidebarOpen = false"
      @logout="logoutStudentSession()"
    />

    <div class="flex-1 flex flex-col min-w-0">
      <OfficerTopNav
        :officer-name="authUser?.name || 'System Administrator'"
        :role-title="authUser?.role?.description || 'System Administrator'"
        :officer-id="authUser?.role?.name === 'admin' ? 'ADMIN-001' : officerProfileSummary.officerId"
        :avatar-initials="authUser ? userInitials : 'AD'"
        :active-section-label="activeSectionLabel"
        v-model:global-search-query="globalSearchQuery"
        :notifications="notifications"
        :notification-dropdown-open="notificationDropdownOpen"
        :profile-dropdown-open="profileDropdownOpen"
        @open-mobile-sidebar="mobileSidebarOpen = true"
        @toggle-notification-dropdown="
          notificationDropdownOpen = !notificationDropdownOpen;
          profileDropdownOpen = false
        "
        @toggle-profile-dropdown="
          profileDropdownOpen = !profileDropdownOpen;
          notificationDropdownOpen = false
        "
        @close-dropdowns="
          notificationDropdownOpen = false;
          profileDropdownOpen = false
        "
        @mark-all-notifications-read="
          notifications.forEach((n) => {
            n.unread = false
          })
        "
        @select-nav="handleSelectModule"
        @logout="logoutStudentSession()"
      />

      <main class="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1440px] w-full mx-auto space-y-6">

        <!-- 1. FACULTIES & MAJORS (LIVE API CRUD) -->
        <section v-if="activeSidebarId === 'admin-programs'" class="space-y-6">
          <div
            v-if="catalogError"
            class="p-3.5 rounded-[4px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
          >
            {{ catalogError }}
          </div>
          <div
            v-if="catalogSuccess"
            class="p-3.5 rounded-[4px] bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-[13px]"
          >
            {{ catalogSuccess }}
          </div>

          <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <!-- Faculties Card -->
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h2 class="text-[16px] font-bold">Faculties ({{ faculties.length }})</h2>
                <button
                  type="button"
                  class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                  @click="loadCatalog(true)"
                >
                  Refresh
                </button>
              </div>

              <form class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F9FAFB] p-3.5 rounded-[4px] border border-[#EBECEF]" @submit.prevent="handleCreateFaculty">
                <input
                  v-model="facultyForm.name"
                  type="text"
                  placeholder="Faculty Name (e.g. Faculty of Law)"
                  class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                />
                <input
                  v-model="facultyForm.short_name"
                  type="text"
                  placeholder="Short Name (e.g. Law)"
                  class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                />
                <input
                  v-model="facultyForm.description"
                  type="text"
                  placeholder="Short description (optional)"
                  class="sm:col-span-2 px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                />
                <button
                  type="submit"
                  class="sm:col-span-2 py-2 px-4 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13px] font-semibold rounded-[3px] cursor-pointer"
                >
                  + Add Faculty
                </button>
              </form>

              <div v-if="isLoadingCatalog" class="text-[13px] text-[#6B7280] py-4">
                Loading faculties...
              </div>
              <ul v-else class="divide-y divide-[#EBECEF]">
                <li
                  v-for="fac in faculties"
                  :key="fac.id"
                  class="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p class="text-[13.5px] font-semibold text-[#252525]">{{ fac.name }}</p>
                    <p class="text-[12px] text-[#6B7280]">
                      {{ fac.short_name }} • {{ fac.majors_count ?? 0 }} majors
                    </p>
                  </div>
                  <button
                    type="button"
                    class="text-[12px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                    @click="handleDeleteFaculty(fac.id)"
                  >
                    Delete
                  </button>
                </li>
              </ul>
            </div>

            <!-- Majors Card -->
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
              <h2 class="text-[16px] font-bold">Majors ({{ majors.length }})</h2>

              <form class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F9FAFB] p-3.5 rounded-[4px] border border-[#EBECEF]" @submit.prevent="handleCreateMajor">
                <select
                  v-model.number="majorForm.faculty_id"
                  class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                >
                  <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
                    {{ fac.name }}
                  </option>
                </select>
                <input
                  v-model="majorForm.name"
                  type="text"
                  placeholder="Major Name"
                  class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                />
                <select
                  v-model="majorForm.degree_level"
                  class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                >
                  <option value="Bachelor's Degree">Bachelor's Degree</option>
                  <option value="Master's Degree">Master's Degree</option>
                  <option value="Diploma / Foundation">Diploma / Foundation</option>
                </select>
                <select
                  v-model="majorForm.study_mode"
                  class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                >
                  <option value="Full-Time">Full-Time</option>
                  <option value="Part-Time / Weekend">Part-Time / Weekend</option>
                  <option value="Evening">Evening</option>
                </select>
                <input
                  v-model="majorForm.summary"
                  type="text"
                  placeholder="Summary (optional)"
                  class="sm:col-span-2 px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
                />
                <button
                  type="submit"
                  class="sm:col-span-2 py-2 px-4 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13px] font-semibold rounded-[3px] cursor-pointer"
                >
                  + Add Major
                </button>
              </form>

              <ul class="divide-y divide-[#EBECEF]">
                <li
                  v-for="maj in majors"
                  :key="maj.id"
                  class="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <p class="text-[13.5px] font-semibold text-[#252525]">{{ maj.name }}</p>
                    <p class="text-[12px] text-[#6B7280]">
                      {{ maj.faculty?.name }} • {{ maj.degree_level }} • {{ maj.study_mode }}
                    </p>
                  </div>
                  <button
                    type="button"
                    class="text-[12px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                    @click="handleDeleteMajor(maj.id)"
                  >
                    Delete
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <!-- 2. STAFF & STUDENT USERS (MOVED FROM STAFF PORTAL) -->
        <section v-else-if="activeSidebarId === 'admin-users'" class="space-y-6">
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
            <h2 class="text-[16px] font-bold">Admission Officers (Staff Accounts)</h2>
            <form class="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#F9FAFB] p-3.5 rounded-[4px] border border-[#EBECEF]" @submit.prevent="handleAddStaff">
              <input
                v-model="newStaff.name"
                type="text"
                placeholder="Officer Full Name"
                class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
              />
              <input
                v-model="newStaff.email"
                type="email"
                placeholder="officer@rupp.edu.kh"
                class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
              />
              <select
                v-model="newStaff.assignedFaculty"
                class="px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-[3px]"
              >
                <option value="Faculty of Engineering">Faculty of Engineering</option>
                <option value="Faculty of Information Technology">Faculty of Information Technology</option>
                <option value="Faculty of Science">Faculty of Science</option>
                <option value="Faculty of Business and Economics">Faculty of Business and Economics</option>
              </select>
              <button
                type="submit"
                class="py-2 px-4 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13px] font-semibold rounded-[3px] cursor-pointer"
              >
                + Provision Staff
              </button>
            </form>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-[13px]">
                <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase">
                  <tr>
                    <th class="px-4 py-2.5">Officer</th>
                    <th class="px-4 py-2.5">Assigned Faculty</th>
                    <th class="px-4 py-2.5">Pending Queue</th>
                    <th class="px-4 py-2.5">Reviewed (7d)</th>
                    <th class="px-4 py-2.5">Status</th>
                    <th class="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#EBECEF]">
                  <tr v-for="staff in staffOfficers" :key="staff.id">
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[#252525]">{{ staff.name }}</p>
                      <p class="text-[12px] text-[#6B7280]">{{ staff.email }} • {{ staff.id }}</p>
                    </td>
                    <td class="px-4 py-3">{{ staff.assignedFaculty }}</td>
                    <td class="px-4 py-3 font-semibold text-[#781D2B]">{{ staff.pendingQueue }}</td>
                    <td class="px-4 py-3">{{ staff.reviewedThisWeek }}</td>
                    <td class="px-4 py-3">
                      <span
                        class="px-2 py-0.5 rounded-[3px] text-[11px] font-semibold"
                        :class="
                          staff.active
                            ? 'bg-[#F0FDF4] text-[#166534]'
                            : 'bg-[#FEF2F2] text-[#B91C1C]'
                        "
                      >
                        {{ staff.active ? 'Active' : 'Suspended' }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-right">
                      <button
                        type="button"
                        class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
                        @click="staff.active = !staff.active"
                      >
                        {{ staff.active ? 'Suspend' : 'Activate' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Full University Student Directory (All Faculties) -->
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-[16px] font-bold">
                All Student Applicants ({{ allApplications.length }})
              </h2>
              <span class="text-[12px] text-[#6B7280]">Across all faculties</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-[13px]">
                <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase">
                  <tr>
                    <th class="px-4 py-2.5">Student</th>
                    <th class="px-4 py-2.5">Application ID</th>
                    <th class="px-4 py-2.5">Faculty &amp; Major</th>
                    <th class="px-4 py-2.5">Phone</th>
                    <th class="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#EBECEF]">
                  <tr v-for="app in allApplications" :key="app.applicationId">
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[#252525]">{{ app.studentName }}</p>
                      <p class="text-[12px] text-[#6B7280]">{{ app.email }}</p>
                    </td>
                    <td class="px-4 py-3 font-mono text-[12px]">{{ app.applicationId }}</td>
                    <td class="px-4 py-3">
                      <p class="font-medium text-[#252525]">{{ app.faculty }}</p>
                      <p class="text-[12px] text-[#6B7280]">{{ app.major }}</p>
                    </td>
                    <td class="px-4 py-3 text-[#555555]">{{ app.phoneNumber }}</td>
                    <td class="px-4 py-3">
                      <span class="px-2 py-0.5 rounded-[3px] text-[11px] font-semibold bg-[#F5F6F8] text-[#252525]">
                        {{ app.status }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <!-- 3. UNIVERSITY-WIDE OVERVIEW & ALL DATA (ALL FACULTIES) -->
        <section v-else-if="activeSidebarId === 'reports'" class="space-y-6">
          <!-- Whole-University KPI Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5">
              <span class="text-[11px] font-bold uppercase text-[#6B7280]">All Applications</span>
              <p class="text-[28px] font-bold text-[#781D2B] mt-1">{{ universityStats.total }}</p>
              <p class="text-[12px] text-[#555555] mt-1">Across {{ faculties.length || facultyDistribution.length }} faculties</p>
            </div>
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5">
              <span class="text-[11px] font-bold uppercase text-[#6B7280]">Pending Review</span>
              <p class="text-[28px] font-bold text-[#B45309] mt-1">{{ universityStats.pending }}</p>
              <p class="text-[12px] text-[#555555] mt-1">Submitted &amp; Under Review</p>
            </div>
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5">
              <span class="text-[11px] font-bold uppercase text-[#6B7280]">Need Correction</span>
              <p class="text-[28px] font-bold text-[#D97706] mt-1">{{ universityStats.correction }}</p>
              <p class="text-[12px] text-[#555555] mt-1">Awaiting student re-upload</p>
            </div>
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5">
              <span class="text-[11px] font-bold uppercase text-[#6B7280]">Approved</span>
              <p class="text-[28px] font-bold text-[#166534] mt-1">{{ universityStats.approved }}</p>
              <p class="text-[12px] text-[#555555] mt-1">{{ universityStats.approvalRate }}% approval rate</p>
            </div>
            <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5">
              <span class="text-[11px] font-bold uppercase text-[#6B7280]">Faculties &amp; Majors</span>
              <p class="text-[28px] font-bold text-[#252525] mt-1">{{ faculties.length }} / {{ majors.length }}</p>
              <p class="text-[12px] text-[#555555] mt-1">{{ staffOfficers.length }} active staff officers</p>
            </div>
          </div>

          <!-- Whole-University Analytics Charts (All Applications) -->
          <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <!-- Chart 1: University-Wide Status Donut (4 cols) -->
            <article class="xl:col-span-4 bg-white border border-[#E2E4E9] rounded-[4px] p-5 flex flex-col justify-between">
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
                      {{ universityStats.total }}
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
                      {{ seg.count }} <span class="text-[#6B7280] font-normal">({{ seg.pct }}%)</span>
                    </span>
                  </li>
                </ul>
              </div>
            </article>

            <!-- Chart 2: Stacked Faculty Comparison Chart (4 cols) -->
            <article class="xl:col-span-4 bg-white border border-[#E2E4E9] rounded-[4px] p-5 flex flex-col justify-between">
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
                  <!-- Stacked bar: Approved (green) + Pending (burgundy) + Correction (amber) + Rejected (red) -->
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

            <!-- Chart 3: University-Wide Monthly Submissions Area Chart (4 cols) -->
            <article class="xl:col-span-4 bg-white border border-[#E2E4E9] rounded-[4px] p-5 flex flex-col justify-between">
              <div class="pb-3 border-b border-[#EBECEF]">
                <span class="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#781D2B]">
                  UNIVERSITY INTAKE VELOCITY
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
                    :key="pt.month"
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
                  :key="pt.month"
                  class="p-1.5 rounded-[3px] bg-[#FAFAFB] border border-[#EBECEF]"
                >
                  <span class="block text-[10px] font-bold uppercase text-[#6B7280]">{{ pt.month }}</span>
                  <span class="block text-[12px] font-bold text-[#781D2B]">{{ pt.total }}</span>
                </div>
              </div>
            </article>
          </div>

          <!-- Complete University Applications Table (All Faculties) -->
          <div class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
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
                  class="px-3 py-1.5 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-[3px]"
                />
                <select
                  v-model="adminAppFacultyFilter"
                  class="px-3 py-1.5 text-[12.5px] bg-white border border-[#D1D5DB] rounded-[3px]"
                >
                  <option v-for="fac in uniqueAppFaculties" :key="fac" :value="fac">
                    {{ fac }}
                  </option>
                </select>
                <select
                  v-model="adminAppStatusFilter"
                  class="px-3 py-1.5 text-[12.5px] bg-white border border-[#D1D5DB] rounded-[3px]"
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

            <div class="overflow-x-auto">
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
                        class="px-2 py-0.5 rounded-[3px] text-[11px] font-semibold"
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

        <!-- 4. INTAKE & RESULT PUBLISHING -->
        <section v-else-if="activeSidebarId === 'admin-settings'" class="bg-white border border-[#E2E4E9] rounded-[4px] p-6 max-w-2xl space-y-5">
          <h2 class="text-[16px] font-bold">Intake Window &amp; Official Publishing Controls</h2>
          <div
            v-if="settingsSavedToast"
            class="p-3 rounded-[4px] bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-[13px]"
          >
            {{ settingsSavedToast }}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Academic Year</label>
              <input
                v-model="intakeSettings.academicYear"
                type="text"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
              />
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">Application Deadline</label>
              <input
                v-model="intakeSettings.applicationDeadline"
                type="date"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-[3px]"
              />
            </div>
          </div>

          <div class="space-y-3 pt-2">
            <label class="flex items-center justify-between p-3 bg-[#F9FAFB] border border-[#EBECEF] rounded-[4px] cursor-pointer">
              <div>
                <p class="text-[13.5px] font-semibold">Accept New Student Applications</p>
                <p class="text-[12px] text-[#6B7280]">Allow applicants to submit forms for this intake.</p>
              </div>
              <input v-model="intakeSettings.registrationOpen" type="checkbox" class="w-4 h-4 accent-[#781D2B]" />
            </label>
            <label class="flex items-center justify-between p-3 bg-[#F9FAFB] border border-[#EBECEF] rounded-[4px] cursor-pointer">
              <div>
                <p class="text-[13.5px] font-semibold">Publish Official Examination Schedule</p>
                <p class="text-[12px] text-[#6B7280]">Make exam rooms and dates visible in the Student Portal.</p>
              </div>
              <input v-model="intakeSettings.examSchedulePublished" type="checkbox" class="w-4 h-4 accent-[#781D2B]" />
            </label>
            <label class="flex items-center justify-between p-3 bg-[#F9FAFB] border border-[#EBECEF] rounded-[4px] cursor-pointer">
              <div>
                <p class="text-[13.5px] font-semibold">Publish Official Admission Results</p>
                <p class="text-[12px] text-[#6B7280]">Release final admission decisions publicly (Admin only).</p>
              </div>
              <input v-model="intakeSettings.resultsPublished" type="checkbox" class="w-4 h-4 accent-[#781D2B]" />
            </label>
          </div>

          <button
            type="button"
            class="px-5 py-2.5 bg-[#781D2B] hover:bg-[#5E1520] text-white text-[13.5px] font-semibold rounded-[4px] cursor-pointer"
            @click="saveIntakeSettings"
          >
            Save Admin Settings
          </button>
        </section>

        <!-- 5. SYSTEM AUDIT LOGS -->
        <section v-else class="bg-white border border-[#E2E4E9] rounded-[4px] p-5 space-y-4">
          <h2 class="text-[16px] font-bold">System Audit Trail</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-[13px]">
              <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase">
                <tr>
                  <th class="px-4 py-2.5">Timestamp</th>
                  <th class="px-4 py-2.5">Actor</th>
                  <th class="px-4 py-2.5">Action</th>
                  <th class="px-4 py-2.5">Target</th>
                  <th class="px-4 py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#EBECEF]">
                <tr v-for="(log, idx) in auditLogs" :key="idx">
                  <td class="px-4 py-3 text-[#6B7280] whitespace-nowrap">{{ log.time }}</td>
                  <td class="px-4 py-3 font-medium">{{ log.actor }}</td>
                  <td class="px-4 py-3 font-semibold text-[#781D2B]">{{ log.action }}</td>
                  <td class="px-4 py-3">{{ log.target }}</td>
                  <td class="px-4 py-3 text-[#555555]">{{ log.note }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <DashboardFooter />
    </div>
  </div>
</template>
