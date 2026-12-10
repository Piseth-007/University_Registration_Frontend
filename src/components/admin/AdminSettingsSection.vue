<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ApiError } from '../../services/api'
import { fetchAdminSettingsApi, updateAdminSettingsApi } from '../../services/adminPanelService'

const emit = defineEmits<{
  (e: 'saved'): void
}>()

const settings = reactive({
  active_academic_year: '2026-2027',
  intake_name: 'First Intake',
  applications_open: true,
  application_open_date: '',
  application_deadline: '',
  results_publicly_visible: false,
  maintenance_mode: false,
})

const isLoading = ref(false)
const isSaving = ref(false)
const errorMsg = ref('')
const successMsg = ref('')

async function loadSettings() {
  isLoading.value = true
  errorMsg.value = ''
  try {
    const res = await fetchAdminSettingsApi()
    settings.active_academic_year = res.data.active_academic_year
    settings.intake_name = res.data.intake_name
    settings.applications_open = res.data.applications_open
    settings.application_open_date = res.data.application_open_date || ''
    settings.application_deadline = res.data.application_deadline || ''
    settings.results_publicly_visible = res.data.results_publicly_visible
    settings.maintenance_mode = res.data.maintenance_mode
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Unable to load system settings.'
  } finally {
    isLoading.value = false
  }
}

async function saveSettings() {
  isSaving.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    await updateAdminSettingsApi({
      active_academic_year: settings.active_academic_year.trim(),
      intake_name: settings.intake_name.trim(),
      applications_open: settings.applications_open,
      application_open_date: settings.application_open_date || null,
      application_deadline: settings.application_deadline || null,
      results_publicly_visible: settings.results_publicly_visible,
      maintenance_mode: settings.maintenance_mode,
    })
    successMsg.value = 'Intake & system settings saved successfully.'
    emit('saved')
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Unable to save system settings.'
  } finally {
    isSaving.value = false
  }
}

onMounted(() => {
  void loadSettings()
})
</script>

<template>
  <section class="bg-white border border-[#E2E4E9] rounded-2xl p-6 max-w-3xl space-y-5">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2 class="text-[16px] font-bold">Intake Window &amp; Official Publishing Controls</h2>
        <p class="text-[12.5px] text-[#6B7280]">
          Configure academic year, intake dates, application availability, and public results.
        </p>
      </div>
      <button
        type="button"
        class="text-[12px] font-semibold text-[#781D2B] hover:underline cursor-pointer"
        @click="loadSettings"
      >
        {{ isLoading ? 'Loading...' : 'Reload' }}
      </button>
    </div>

    <div
      v-if="errorMsg"
      class="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
    >
      {{ errorMsg }}
    </div>
    <div
      v-if="successMsg"
      class="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-[13px]"
    >
      {{ successMsg }}
    </div>

    <form class="space-y-5" @submit.prevent="saveSettings">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-[12.5px] font-semibold mb-1">Active Academic Year</label>
          <input
            v-model="settings.active_academic_year"
            type="text"
            placeholder="e.g. 2026-2027"
            class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
          />
        </div>
        <div>
          <label class="block text-[12.5px] font-semibold mb-1">Intake Name</label>
          <input
            v-model="settings.intake_name"
            type="text"
            placeholder="e.g. First Intake"
            class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
          />
        </div>
        <div>
          <label class="block text-[12.5px] font-semibold mb-1">Application Open Date</label>
          <input
            v-model="settings.application_open_date"
            type="date"
            class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
          />
        </div>
        <div>
          <label class="block text-[12.5px] font-semibold mb-1">Application Deadline</label>
          <input
            v-model="settings.application_deadline"
            type="date"
            class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
          />
        </div>
      </div>

      <div class="space-y-3 pt-1">
        <label class="flex items-center justify-between p-3.5 bg-[#F9FAFB] border border-[#EBECEF] rounded-xl cursor-pointer">
          <div>
            <p class="text-[13.5px] font-semibold">Accept New Student Applications</p>
            <p class="text-[12px] text-[#6B7280]">
              Allow prospective students to create and submit applications for this intake.
            </p>
          </div>
          <input
            v-model="settings.applications_open"
            type="checkbox"
            class="w-4 h-4 accent-[#781D2B]"
          />
        </label>

        <label class="flex items-center justify-between p-3.5 bg-[#F9FAFB] border border-[#EBECEF] rounded-xl cursor-pointer">
          <div>
            <p class="text-[13.5px] font-semibold">Publish Official Admission Results</p>
            <p class="text-[12px] text-[#6B7280]">
              Make published examination and admission results visible publicly.
            </p>
          </div>
          <input
            v-model="settings.results_publicly_visible"
            type="checkbox"
            class="w-4 h-4 accent-[#781D2B]"
          />
        </label>

        <label class="flex items-center justify-between p-3.5 bg-[#FEF2F2]/60 border border-[#FECACA] rounded-xl cursor-pointer">
          <div>
            <p class="text-[13.5px] font-semibold text-[#991B1B]">Maintenance Mode</p>
            <p class="text-[12px] text-[#7F1D1D]/80">
              Temporarily flag the registration portal as under maintenance.
            </p>
          </div>
          <input
            v-model="settings.maintenance_mode"
            type="checkbox"
            class="w-4 h-4 accent-[#B91C1C]"
          />
        </label>
      </div>

      <button
        type="submit"
        :disabled="isSaving"
        class="px-5 py-2.5 bg-[#781D2B] hover:bg-[#5E1520] disabled:opacity-60 text-white text-[13.5px] font-semibold rounded-xl cursor-pointer"
      >
        {{ isSaving ? 'Saving...' : 'Save Admin Settings' }}
      </button>
    </form>
  </section>
</template>
