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
  bakong_account_id: 'rupp_admissions@aclb',
  bakong_merchant_name: 'ROYAL UNIVERSITY OF PHNOM PENH',
  bakong_merchant_city: 'Phnom Penh',
  bakong_store_label: 'RUPP Admissions',
  bakong_default_fee_usd: 15,
  bakong_khr_rate: 4000,
  bakong_qr_ttl_minutes: 30,
  bakong_api_token: '',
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
    if (res.data.bakong_account_id !== undefined) settings.bakong_account_id = res.data.bakong_account_id
    if (res.data.bakong_merchant_name !== undefined) settings.bakong_merchant_name = res.data.bakong_merchant_name
    if (res.data.bakong_merchant_city !== undefined) settings.bakong_merchant_city = res.data.bakong_merchant_city
    if (res.data.bakong_store_label !== undefined) settings.bakong_store_label = res.data.bakong_store_label
    if (res.data.bakong_default_fee_usd !== undefined) settings.bakong_default_fee_usd = Number(res.data.bakong_default_fee_usd)
    if (res.data.bakong_khr_rate !== undefined) settings.bakong_khr_rate = Number(res.data.bakong_khr_rate)
    if (res.data.bakong_qr_ttl_minutes !== undefined) settings.bakong_qr_ttl_minutes = Number(res.data.bakong_qr_ttl_minutes)
    if (res.data.bakong_api_token !== undefined) settings.bakong_api_token = res.data.bakong_api_token || ''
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
      bakong_account_id: settings.bakong_account_id.trim(),
      bakong_merchant_name: settings.bakong_merchant_name.trim(),
      bakong_merchant_city: settings.bakong_merchant_city.trim(),
      bakong_store_label: settings.bakong_store_label.trim(),
      bakong_default_fee_usd: Number(settings.bakong_default_fee_usd) || 15,
      bakong_khr_rate: Number(settings.bakong_khr_rate) || 4000,
      bakong_qr_ttl_minutes: Number(settings.bakong_qr_ttl_minutes) || 30,
      bakong_api_token: settings.bakong_api_token.trim() || null,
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

      <!-- Dynamic Bakong KHQR Payment Settings -->
      <div class="pt-4 border-t border-[#EBECEF] space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <img src="/images/khqr/khqr-logo-red.svg" alt="KHQR" class="h-4 w-auto object-contain" />
            <div>
              <h3 class="text-[14.5px] font-bold text-[#252525]">
                Dynamic Bakong KHQR Settings
              </h3>
              <p class="text-[12px] text-[#6B7280]">
                Changes take effect immediately on student payment QR codes.
              </p>
            </div>
          </div>
          <span
            class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
            :class="
              settings.bakong_api_token
                ? 'bg-[#ECFDF5] text-[#166534]'
                : 'bg-[#F3F4F6] text-[#6B7280]'
            "
          >
            {{ settings.bakong_api_token ? 'Live Auto-Verify ON' : 'Slip Upload Mode' }}
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-[12.5px] font-semibold mb-1">Bakong Account ID *</label>
            <input
              v-model="settings.bakong_account_id"
              type="text"
              placeholder="e.g. rupp_admissions@aclb"
              class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl font-mono"
            />
          </div>
          <div>
            <label class="block text-[12.5px] font-semibold mb-1">Merchant Name (Max 25 chars) *</label>
            <input
              v-model="settings.bakong_merchant_name"
              type="text"
              maxlength="25"
              placeholder="ROYAL UNIVERSITY OF PHNOM PENH"
              class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
            />
          </div>
          <div>
            <label class="block text-[12.5px] font-semibold mb-1">Merchant City</label>
            <input
              v-model="settings.bakong_merchant_city"
              type="text"
              maxlength="15"
              placeholder="Phnom Penh"
              class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
            />
          </div>
          <div>
            <label class="block text-[12.5px] font-semibold mb-1">Store Label</label>
            <input
              v-model="settings.bakong_store_label"
              type="text"
              maxlength="25"
              placeholder="RUPP Admissions"
              class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
            />
          </div>
          <div>
            <label class="block text-[12.5px] font-semibold mb-1">Application Fee (USD)</label>
            <input
              v-model.number="settings.bakong_default_fee_usd"
              type="number"
              step="0.01"
              min="0.01"
              class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">KHR Rate (per $1)</label>
              <input
                v-model.number="settings.bakong_khr_rate"
                type="number"
                min="1000"
                step="50"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
              />
            </div>
            <div>
              <label class="block text-[12.5px] font-semibold mb-1">QR Expiry (min)</label>
              <input
                v-model.number="settings.bakong_qr_ttl_minutes"
                type="number"
                min="1"
                max="1440"
                class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl"
              />
            </div>
          </div>
          <div class="sm:col-span-2">
            <label class="block text-[12.5px] font-semibold mb-1">
              Bakong Open API JWT Token (Optional — enables automatic payment detection)
            </label>
            <input
              v-model="settings.bakong_api_token"
              type="password"
              autocomplete="off"
              placeholder="Paste Bakong Open API JWT token (leave blank to use payment slip upload)"
              class="w-full px-3 py-2 text-[13px] border border-[#D1D5DB] rounded-xl font-mono"
            />
          </div>
        </div>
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
