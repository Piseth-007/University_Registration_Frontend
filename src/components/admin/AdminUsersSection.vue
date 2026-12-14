<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import ConfirmDeleteModal from './ConfirmDeleteModal.vue'
import UndoToast from './UndoToast.vue'
import ModalTransition from '../common/ModalTransition.vue'
import NumberPopIn from '../common/NumberPopIn.vue'
import PageSideBySide from '../common/PageSideBySide.vue'
import SlidingTabs from '../common/SlidingTabs.vue'
import { ApiError } from '../../services/api'
import {
  createAdminUserApi,
  deleteAdminUserApi,
  fetchAdminUsersApi,
  updateAdminUserApi,
  type ApiAdminUser,
} from '../../services/adminPanelService'
import type { ApiFaculty } from '../../services/programService'
import { authUser } from '../../stores/auth'
import type { OfficerManagedApplicationRecord } from '../../types/admissions'

const props = defineProps<{
  faculties: ApiFaculty[]
  allApplications: OfficerManagedApplicationRecord[]
}>()

const emit = defineEmits<{
  (e: 'mutated'): void
}>()

const users = ref<ApiAdminUser[]>([])
const summary = reactive({
  total: 0,
  admin: 0,
  staff: 0,
  student: 0,
})
const meta = reactive({
  current_page: 1,
  last_page: 1,
  per_page: 15,
  total: 0,
})

const roleFilter = ref<'ALL' | 'admin' | 'staff' | 'student'>('ALL')
const facultyFilter = ref<string | number>('ALL')
const searchQuery = ref('')
const applicantSearch = ref('')
const isLoading = ref(false)
const isSaving = ref(false)
const errorMsg = ref('')
const successMsg = ref('')

const isUserModalOpen = ref(false)
const modalErrorMsg = ref('')
const editingUserId = ref<number | null>(null)
const userForm = reactive({
  name: '',
  email: '',
  password: '',
  phone: '',
  role: 'staff' as 'admin' | 'staff' | 'student',
  faculty_id: null as number | null,
})

const hasActiveFilters = computed(
  () =>
    roleFilter.value !== 'ALL' ||
    facultyFilter.value !== 'ALL' ||
    searchQuery.value.trim().length > 0,
)

const filteredApplicants = computed(() => {
  const q = applicantSearch.value.trim().toLowerCase()
  if (!q) return props.allApplications
  return props.allApplications.filter(
    (app) =>
      app.studentName.toLowerCase().includes(q) ||
      app.email.toLowerCase().includes(q) ||
      app.applicationId.toLowerCase().includes(q) ||
      app.faculty.toLowerCase().includes(q) ||
      app.major.toLowerCase().includes(q),
  )
})

const roleTabs: Array<{ id: 'ALL' | 'admin' | 'staff' | 'student'; label: string }> = [
  { id: 'ALL', label: 'All Roles' },
  { id: 'admin', label: 'Admins' },
  { id: 'staff', label: 'Staff' },
  { id: 'student', label: 'Students' },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] || ''}${parts[parts.length - 1]![0] || ''}`.toUpperCase()
}

watch(
  () => props.faculties,
  (list) => {
    if (userForm.role === 'staff' && userForm.faculty_id === null && list[0]) {
      userForm.faculty_id = list[0].id
    }
  },
  { immediate: true },
)

async function loadUsers(page = 1) {
  isLoading.value = true
  errorMsg.value = ''
  try {
    const res = await fetchAdminUsersApi({
      role: roleFilter.value,
      faculty_id: facultyFilter.value,
      search: searchQuery.value,
      page,
      per_page: meta.per_page,
    })
    users.value = res.data
    summary.total = res.summary.total
    summary.admin = res.summary.admin
    summary.staff = res.summary.staff
    summary.student = res.summary.student
    meta.current_page = res.meta.current_page
    meta.last_page = res.meta.last_page
    meta.total = res.meta.total
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Unable to load users from API.'
  } finally {
    isLoading.value = false
  }
}

const roleTabDirection = ref<'forward' | 'backward'>('forward')

function selectRoleTab(role: 'ALL' | 'admin' | 'staff' | 'student') {
  const prevIdx = roleTabs.findIndex((t) => t.id === roleFilter.value)
  const nextIdx = roleTabs.findIndex((t) => t.id === role)
  roleTabDirection.value = nextIdx < prevIdx ? 'backward' : 'forward'
  roleFilter.value = role
  void loadUsers(1)
}

function resetFilters() {
  roleFilter.value = 'ALL'
  facultyFilter.value = 'ALL'
  searchQuery.value = ''
  void loadUsers(1)
}

function resetForm() {
  editingUserId.value = null
  userForm.name = ''
  userForm.email = ''
  userForm.password = ''
  userForm.phone = ''
  userForm.role = 'staff'
  userForm.faculty_id = props.faculties[0]?.id ?? null
  modalErrorMsg.value = ''
}

function openCreateUserModal() {
  resetForm()
  errorMsg.value = ''
  successMsg.value = ''
  isUserModalOpen.value = true
}

function closeUserModal() {
  if (isSaving.value) return
  isUserModalOpen.value = false
  resetForm()
}

function startEditUser(user: ApiAdminUser) {
  editingUserId.value = user.id
  userForm.name = user.name
  userForm.email = user.email
  userForm.password = ''
  userForm.phone = user.phone || ''
  userForm.role = (user.role?.name as 'admin' | 'staff' | 'student') || 'student'
  userForm.faculty_id = user.faculty_id ?? null
  modalErrorMsg.value = ''
  errorMsg.value = ''
  successMsg.value = ''
  isUserModalOpen.value = true
}

async function handleSubmitUser() {
  if (!userForm.name.trim() || !userForm.email.trim()) {
    modalErrorMsg.value = 'Full name and email are required.'
    return
  }
  if (editingUserId.value === null && userForm.password.length < 8) {
    modalErrorMsg.value = 'Password must be at least 8 characters for new accounts.'
    return
  }

  isSaving.value = true
  modalErrorMsg.value = ''
  errorMsg.value = ''
  successMsg.value = ''
  try {
    if (editingUserId.value !== null) {
      await updateAdminUserApi(editingUserId.value, {
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone.trim() || null,
        role: userForm.role,
        faculty_id: userForm.role === 'staff' ? userForm.faculty_id : null,
        ...(userForm.password.trim() ? { password: userForm.password.trim() } : {}),
      })
      successMsg.value = `Updated account for ${userForm.name.trim()}.`
    } else {
      await createAdminUserApi({
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        password: userForm.password,
        phone: userForm.phone.trim() || null,
        role: userForm.role,
        faculty_id: userForm.role === 'staff' ? userForm.faculty_id : null,
      })
      successMsg.value = `Created ${userForm.role} account for ${userForm.name.trim()}.`
    }
    isUserModalOpen.value = false
    resetForm()
    await loadUsers(meta.current_page)
    emit('mutated')
  } catch (error) {
    modalErrorMsg.value =
      error instanceof ApiError ? error.message : 'Failed to save user account.'
  } finally {
    isSaving.value = false
  }
}

// --- Confirm Delete Modal & Undoable Delete Toast ---
const UNDO_SECONDS = 6
const deleteModalUser = ref<ApiAdminUser | null>(null)
const pendingDelete = ref<{
  user: ApiAdminUser
  index: number
  secondsLeft: number
  intervalId: ReturnType<typeof setInterval> | null
} | null>(null)

function clearPendingTimer() {
  if (pendingDelete.value?.intervalId) {
    clearInterval(pendingDelete.value.intervalId)
    pendingDelete.value.intervalId = null
  }
}

async function commitPendingDelete() {
  const current = pendingDelete.value
  if (!current) return
  clearPendingTimer()
  pendingDelete.value = null

  try {
    await deleteAdminUserApi(current.user.id)
    await loadUsers(meta.current_page)
    emit('mutated')
  } catch (error) {
    // Restore item if backend delete fails
    users.value.splice(Math.min(current.index, users.value.length), 0, current.user)
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Failed to delete user.'
  }
}

function requestDeleteUser(user: ApiAdminUser) {
  if (authUser.value && authUser.value.id === user.id) return
  deleteModalUser.value = user
}

function cancelDeleteModal() {
  deleteModalUser.value = null
}

async function confirmDeleteUser() {
  const target = deleteModalUser.value
  if (!target) return
  deleteModalUser.value = null

  // If another delete was still counting down, commit it first
  if (pendingDelete.value) {
    await commitPendingDelete()
  }

  errorMsg.value = ''
  successMsg.value = ''
  if (editingUserId.value === target.id) {
    isUserModalOpen.value = false
    resetForm()
  }

  const idx = users.value.findIndex((u) => u.id === target.id)
  if (idx !== -1) {
    users.value.splice(idx, 1)
  }

  const entry = {
    user: target,
    index: idx === -1 ? 0 : idx,
    secondsLeft: UNDO_SECONDS,
    intervalId: null as ReturnType<typeof setInterval> | null,
  }
  pendingDelete.value = entry

  entry.intervalId = setInterval(() => {
    if (!pendingDelete.value) return
    pendingDelete.value.secondsLeft -= 1
    if (pendingDelete.value.secondsLeft <= 0) {
      void commitPendingDelete()
    }
  }, 1000)
}

function undoPendingDelete() {
  const current = pendingDelete.value
  if (!current) return
  clearPendingTimer()
  pendingDelete.value = null
  users.value.splice(Math.min(current.index, users.value.length), 0, current.user)
  successMsg.value = `Restored user ${current.user.name}.`
}

onBeforeUnmount(() => {
  if (pendingDelete.value) {
    void commitPendingDelete()
  }
})

onMounted(() => {
  void loadUsers(1)
})
</script>

<template>
  <section class="space-y-6">
    <!-- Top Page Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <span class="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          ACCESS &amp; DIRECTORY MANAGEMENT
        </span>
        <h1 class="text-[20px] font-bold text-[#252525] mt-0.5">
          Staff &amp; Student Users
        </h1>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F9FAFB] rounded-xl shadow-2xs transition-colors cursor-pointer"
          @click="loadUsers(meta.current_page)"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
            <path d="M16 16h5v5" />
          </svg>
          <span>{{ isLoading ? 'Refreshing...' : 'Refresh' }}</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-white bg-[#781D2B] hover:bg-[#5E1520] rounded-xl shadow-xs transition-colors cursor-pointer"
          @click="openCreateUserModal"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          <span>Create User</span>
        </button>
      </div>
    </div>

    <!-- Role Summary Stat Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white rounded-2xl p-4 border border-[#E2E4E9]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
            Total Accounts
          </span>
          <span class="w-8 h-8 rounded-xl bg-[#F5F6F8] text-[#252525] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
        </div>
        <p class="text-[26px] font-bold text-[#252525] mt-2 leading-none">
          <NumberPopIn :value="summary.total" />
        </p>
      
      </div>

      <div class="bg-white rounded-2xl p-4 border border-[#E2E4E9]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
            Administrators
          </span>
          <span class="w-8 h-8 rounded-xl bg-[#FDF2F4] text-[#781D2B] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
            </svg>
          </span>
        </div>
        <p class="text-[26px] font-bold text-[#781D2B] mt-2 leading-none">
          <NumberPopIn :value="summary.admin" />
        </p>
       
      </div>

      <div class="bg-white rounded-2xl p-4 border border-[#E2E4E9]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
            Staff Officers
          </span>
          <span class="w-8 h-8 rounded-xl bg-[#FFFBEB] text-[#B45309] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect width="18" height="14" x="3" y="5" rx="2" />
              <path d="M7 15h4" />
              <path d="M15 15h2" />
              <path d="M7 11h10" />
            </svg>
          </span>
        </div>
        <p class="text-[26px] font-bold text-[#B45309] mt-2 leading-none">
          <NumberPopIn :value="summary.staff" />
        </p>
       
      </div>

      <div class="bg-white rounded-2xl p-4 border border-[#E2E4E9]">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
            Students
          </span>
          <span class="w-8 h-8 rounded-xl bg-[#F0FDF4] text-[#166534] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </span>
        </div>
        <p class="text-[26px] font-bold text-[#166534] mt-2 leading-none">
          <NumberPopIn :value="summary.student" />
        </p>

      </div>
    </div>

    <!-- Feedback Banners -->
    <div
      v-if="errorMsg"
      class="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px] flex items-center justify-between gap-3"
    >
      <span>{{ errorMsg }}</span>
      <button
        type="button"
        class="px-2.5 py-1 text-[11.5px] font-semibold bg-white border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
        @click="errorMsg = ''"
      >
        Dismiss
      </button>
    </div>
    <div
      v-if="successMsg"
      class="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-[13px] flex items-center justify-between gap-3"
    >
      <span>{{ successMsg }}</span>
      <button
        type="button"
        class="px-2.5 py-1 text-[11.5px] font-semibold bg-white border border-[#BBF7D0] rounded-lg hover:bg-[#DCFCE7] cursor-pointer"
        @click="successMsg = ''"
      >
        Dismiss
      </button>
    </div>

    <!-- User Directory Card -->
    <div class="bg-white border border-[#E2E4E9] rounded-2xl overflow-hidden">
      <!-- Toolbar: Role Segmented Buttons + Search & Faculty Filters -->
      <div class="p-5 border-b border-[#EBECEF] space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <!-- Segmented Role Filter Buttons -->
          <SlidingTabs
            :model-value="roleFilter"
            indicator-class="bg-[#781D2B] rounded-lg shadow-2xs"
            class="inline-flex flex-wrap items-center gap-1.5 p-1 bg-[#F5F6F8] rounded-xl border border-[#E5E7EB]"
          >
            <button
              v-for="tab in roleTabs"
              :key="tab.id"
              type="button"
              :data-tab-active="roleFilter === tab.id ? 'true' : undefined"
              class="t-tab px-3 py-1.5 text-[12.5px] font-semibold rounded-lg transition-colors cursor-pointer"
              :class="
                roleFilter === tab.id
                  ? 'text-white'
                  : 'text-[#555555] hover:text-[#252525]'
              "
              @click="selectRoleTab(tab.id)"
            >
              {{ tab.label }}
            </button>
          </SlidingTabs>

          <!-- Search & Faculty Filter Controls -->
          <div class="flex flex-wrap items-center gap-2">
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Search name, email, phone..."
              class="px-3 py-2 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B] min-w-[200px]"
              @keyup.enter="loadUsers(1)"
            />
            <select
              v-model="facultyFilter"
              class="px-3 py-2 text-[12.5px] bg-white border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
              @change="loadUsers(1)"
            >
              <option value="ALL">All Faculties</option>
              <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
                {{ fac.short_name || fac.name }}
              </option>
            </select>
            <button
              type="button"
              class="px-3.5 py-2 text-[12.5px] font-semibold text-white bg-[#252525] hover:bg-[#111827] rounded-xl transition-colors cursor-pointer"
              @click="loadUsers(1)"
            >
              Search
            </button>
            <button
              v-if="hasActiveFilters"
              type="button"
              class="px-3 py-2 text-[12.5px] font-semibold text-[#555555] bg-[#F5F6F8] hover:bg-[#E5E7EB] border border-[#E2E4E9] rounded-xl transition-colors cursor-pointer"
              @click="resetFilters"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      <!-- Users Table -->
      <PageSideBySide :direction="roleTabDirection">
        <div :key="roleFilter">
          <div v-if="isLoading" class="py-10 text-center text-[13px] text-[#6B7280]">
        Loading user directory...
      </div>
      <div v-else-if="users.length === 0" class="py-10 px-5 text-center space-y-3">
        <p class="text-[13.5px] font-medium text-[#555555]">
          No user accounts match the current filters.
        </p>
        <div class="flex items-center justify-center gap-2">
          <button
            v-if="hasActiveFilters"
            type="button"
            class="px-3.5 py-2 text-[12.5px] font-semibold text-[#252525] bg-[#F5F6F8] hover:bg-[#E5E7EB] border border-[#D1D5DB] rounded-xl cursor-pointer"
            @click="resetFilters"
          >
            Clear Filters
          </button>
          <button
            type="button"
            class="px-3.5 py-2 text-[12.5px] font-semibold text-white bg-[#781D2B] hover:bg-[#5E1520] rounded-xl cursor-pointer"
            @click="openCreateUserModal"
          >
            + Create User
          </button>
        </div>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-[13px]">
          <thead class="bg-[#F9FAFB] text-[#555555] text-[11.5px] uppercase border-b border-[#EBECEF]">
            <tr>
              <th class="px-5 py-3">User Account</th>
              <th class="px-4 py-3">Role</th>
              <th class="px-4 py-3">Assigned Faculty</th>
              <th class="px-4 py-3">Applications</th>
              <th class="px-4 py-3">Created</th>
              <th class="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#EBECEF]">
            <tr
              v-for="u in users"
              :key="u.id"
              class="hover:bg-[#FAFAFB] transition-colors"
            >
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <span
                    class="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-[12px] font-bold"
                    :class="
                      u.role?.name === 'admin'
                        ? 'bg-[#FDF2F4] text-[#781D2B]'
                        : u.role?.name === 'staff'
                          ? 'bg-[#FFFBEB] text-[#B45309]'
                          : 'bg-[#F0FDF4] text-[#166534]'
                    "
                  >
                    {{ getInitials(u.name) }}
                  </span>
                  <div class="min-w-0">
                    <p class="font-semibold text-[#252525] truncate">
                      {{ u.name }}
                      <span
                        v-if="authUser?.id === u.id"
                        class="ml-1.5 px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-[#F5F6F8] text-[#6B7280]"
                      >
                        You
                      </span>
                    </p>
                    <p class="text-[12px] text-[#6B7280] truncate">
                      {{ u.email }}<template v-if="u.phone"> • {{ u.phone }}</template>
                    </p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3.5">
                <span
                  class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize"
                  :class="
                    u.role?.name === 'admin'
                      ? 'bg-[#FDF2F4] text-[#781D2B] border border-[#F5D0D6]'
                      : u.role?.name === 'staff'
                        ? 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                        : 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]'
                  "
                >
                  {{ u.role?.name || 'user' }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-[#555555]">
                {{ u.faculty?.name || (u.role?.name === 'staff' ? 'All Faculties' : '—') }}
              </td>
              <td class="px-4 py-3.5">
                <span class="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#F5F6F8] text-[#252525] font-semibold text-[12px]">
                  {{ u.applications_count ?? 0 }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-[#6B7280] whitespace-nowrap">
                {{ u.created_at ? new Date(u.created_at).toLocaleDateString() : '—' }}
              </td>
              <td class="px-5 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-2">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] hover:border-[#9CA3AF] rounded-lg transition-colors cursor-pointer"
                    @click="startEditUser(u)"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                    </svg>
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    :disabled="authUser?.id === u.id"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                    @click="requestDeleteUser(u)"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                    <span>Delete</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
        </div>
      </PageSideBySide>

      <!-- Pagination Footer -->
      <div
        v-if="meta.last_page > 1"
        class="px-5 py-3.5 border-t border-[#EBECEF] bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#6B7280]"
      >
        <span>
          Showing page <strong class="text-[#252525]">{{ meta.current_page }}</strong> of
          <strong class="text-[#252525]">{{ meta.last_page }}</strong> ({{ meta.total }} accounts)
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="meta.current_page <= 1"
            class="px-3.5 py-1.5 text-[12.5px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
            @click="loadUsers(meta.current_page - 1)"
          >
            Previous
          </button>
          <button
            type="button"
            :disabled="meta.current_page >= meta.last_page"
            class="px-3.5 py-1.5 text-[12.5px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
            @click="loadUsers(meta.current_page + 1)"
          >
            Next
          </button>
        </div>
      </div>
    </div>

    <!-- All Student Applicants Overview Card -->
    <div class="bg-white border border-[#E2E4E9] rounded-2xl overflow-hidden">
      <div class="p-5 border-b border-[#EBECEF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-[16px] font-bold text-[#252525]">
            All Student Applicants ({{ filteredApplicants.length }})
          </h2>
        </div>
        <input
          v-model="applicantSearch"
          type="search"
          placeholder="Filter applicants by name, ID, faculty..."
          class="px-3 py-1.5 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B] sm:w-72"
        />
      </div>

      <div v-if="filteredApplicants.length === 0" class="py-8 text-center text-[13px] text-[#6B7280]">
        No student applications found.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-[13px]">
          <thead class="bg-[#F9FAFB] text-[#555555] text-[11.5px] uppercase border-b border-[#EBECEF]">
            <tr>
              <th class="px-5 py-3">Student</th>
              <th class="px-4 py-3">Application ID</th>
              <th class="px-4 py-3">Faculty &amp; Major</th>
              <th class="px-4 py-3">Phone</th>
              <th class="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#EBECEF]">
            <tr
              v-for="app in filteredApplicants"
              :key="app.applicationId"
              class="hover:bg-[#FAFAFB] transition-colors"
            >
              <td class="px-5 py-3">
                <p class="font-semibold text-[#252525]">{{ app.studentName }}</p>
                <p class="text-[12px] text-[#6B7280]">{{ app.email }}</p>
              </td>
              <td class="px-4 py-3 font-mono text-[12px] font-semibold text-[#781D2B]">
                {{ app.applicationId }}
              </td>
              <td class="px-4 py-3">
                <p class="font-medium text-[#252525]">{{ app.faculty }}</p>
                <p class="text-[12px] text-[#6B7280]">{{ app.major }}</p>
              </td>
              <td class="px-4 py-3 text-[#555555]">{{ app.phoneNumber }}</td>
              <td class="px-5 py-3">
                <span
                  class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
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

    <!-- Create / Edit User Popup Modal -->
    <ModalTransition>
      <div
        v-if="isUserModalOpen"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4"
        role="dialog"
        aria-modal="true"
        :aria-label="editingUserId !== null ? 'Edit User Account' : 'Create User Account'"
        @click.self="closeUserModal"
      >
        <div class="t-modal-panel bg-white border border-[#E2E4E9] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div class="px-5 py-4 border-b border-[#EBECEF] bg-[#FAFAFB] flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="w-9 h-9 rounded-xl bg-[#FDF2F4] text-[#781D2B] flex items-center justify-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" x2="19" y1="8" y2="14" />
                <line x1="22" x2="16" y1="11" y2="11" />
              </svg>
            </span>
            <div>
              <h3 class="text-[16px] font-bold text-[#252525]">
                {{ editingUserId !== null ? `Edit User #${editingUserId}` : 'Create New User Account' }}
              </h3>
              
            </div>
          </div>
          <button
            type="button"
            class="p-2 rounded-xl text-[#6B7280] bg-white border border-[#E2E4E9] hover:text-[#252525] hover:bg-[#F5F6F8] cursor-pointer"
            aria-label="Close modal"
            @click="closeUserModal"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <form class="p-5 space-y-4" @submit.prevent="handleSubmitUser">
          <div
            v-if="modalErrorMsg"
            class="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
          >
            {{ modalErrorMsg }}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div class="sm:col-span-2">
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Full Name *</label>
              <input
                v-model="userForm.name"
                type="text"
                required
                placeholder="e.g. Sokha Meas"
                class="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Email Address *</label>
              <input
                v-model="userForm.email"
                type="email"
                required
                placeholder="user@rupp.edu.kh"
                class="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Phone Number</label>
              <input
                v-model="userForm.phone"
                type="text"
                placeholder="012 345 678 (optional)"
                class="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">
                Password {{ editingUserId !== null ? '(Optional)' : '*' }}
              </label>
              <input
                v-model="userForm.password"
                type="password"
                :required="editingUserId === null"
                :placeholder="editingUserId !== null ? 'Leave blank to keep current' : 'Min 8 characters'"
                class="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
              />
            </div>

            <div>
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">Account Role *</label>
              <select
                v-model="userForm.role"
                class="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl focus:outline-none focus:border-[#781D2B]"
              >
                <option value="staff">Staff Officer</option>
                <option value="admin">Administrator</option>
                <option value="student">Student</option>
              </select>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-[12px] font-semibold text-[#374151] mb-1">
                Assigned Faculty (Staff Officers)
              </label>
              <select
                v-model="userForm.faculty_id"
                :disabled="userForm.role !== 'staff'"
                class="w-full px-3 py-2 text-[13px] bg-white border border-[#D1D5DB] rounded-xl disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF] focus:outline-none focus:border-[#781D2B]"
              >
                <option :value="null">
                  {{ userForm.role === 'staff' ? 'All Faculties (Unscoped)' : 'Not applicable for this role' }}
                </option>
                <option v-for="fac in faculties" :key="fac.id" :value="fac.id">
                  {{ fac.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="pt-4 border-t border-[#EBECEF] flex items-center justify-end gap-2.5">
            <button
              type="button"
              :disabled="isSaving"
              class="px-4 py-2 text-[13px] font-semibold text-[#252525] bg-white border border-[#D1D5DB] hover:bg-[#F5F6F8] rounded-xl transition-colors cursor-pointer"
              @click="closeUserModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              :disabled="isSaving"
              class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold text-white bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-60 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <span>
                {{
                  isSaving
                    ? 'Saving...'
                    : editingUserId !== null
                      ? 'Save Changes'
                      : 'Create User'
                }}
              </span>
            </button>
          </div>
        </form>
        </div>
      </div>
    </ModalTransition>

    <!-- Confirm Delete Verification Modal -->
    <ConfirmDeleteModal
      :open="deleteModalUser !== null"
      title="Delete User Account?"
      description="This user will be removed from the system and lose portal access. You will have a few seconds to undo after confirming."
      :item-label="deleteModalUser ? `${deleteModalUser.name} (${deleteModalUser.email})` : ''"
      confirm-label="Yes, Delete User"
      @cancel="cancelDeleteModal"
      @confirm="confirmDeleteUser"
    />

    <!-- Undo Delete Toast -->
    <UndoToast
      :visible="pendingDelete !== null"
      :message="pendingDelete ? `Deleted user ${pendingDelete.user.name}` : ''"
      :seconds-left="pendingDelete?.secondsLeft ?? 0"
      :total-seconds="UNDO_SECONDS"
      @undo="undoPendingDelete"
      @dismiss="commitPendingDelete"
    />
  </section>
</template>
