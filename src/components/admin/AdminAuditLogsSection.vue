<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ApiError } from '../../services/api'
import { fetchAdminAuditLogsApi, type ApiAuditLog } from '../../services/adminPanelService'

const logs = ref<ApiAuditLog[]>([])
const isLoading = ref(false)
const errorMsg = ref('')
const searchQuery = ref('')
const actionFilter = ref('ALL')
const meta = reactive({
  current_page: 1,
  last_page: 1,
  per_page: 20,
  total: 0,
})

const actionOptions = [
  'ALL',
  'user.created',
  'user.updated',
  'user.deleted',
  'settings.updated',
  'application.approved',
  'application.rejected',
  'examination.published',
]

async function loadLogs(page = 1) {
  isLoading.value = true
  errorMsg.value = ''
  try {
    const res = await fetchAdminAuditLogsApi({
      action: actionFilter.value,
      search: searchQuery.value,
      page,
      per_page: meta.per_page,
    })
    logs.value = res.data
    meta.current_page = res.meta.current_page
    meta.last_page = res.meta.last_page
    meta.total = res.meta.total
  } catch (error) {
    errorMsg.value =
      error instanceof ApiError ? error.message : 'Unable to load system audit logs.'
  } finally {
    isLoading.value = false
  }
}

defineExpose({
  refresh: () => loadLogs(1),
})

onMounted(() => {
  void loadLogs(1)
})
</script>

<template>
  <section class="bg-white border border-[#E2E4E9] rounded-2xl p-5 space-y-4">
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div>
        <h2 class="text-[16px] font-bold">System Audit Trail ({{ meta.total }})</h2>
        <p class="text-[12.5px] text-[#6B7280]">
          Chronological record of administrative actions, user changes, and settings updates.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search actor, action, remarks..."
          class="px-3 py-1.5 text-[12.5px] bg-[#F9FAFB] border border-[#D1D5DB] rounded-xl"
          @keyup.enter="loadLogs(1)"
        />
        <select
          v-model="actionFilter"
          class="px-3 py-1.5 text-[12.5px] bg-white border border-[#D1D5DB] rounded-xl"
          @change="loadLogs(1)"
        >
          <option v-for="act in actionOptions" :key="act" :value="act">
            {{ act === 'ALL' ? 'All Actions' : act }}
          </option>
        </select>
        <button
          type="button"
          class="px-3 py-1.5 text-[12.5px] font-semibold text-[#781D2B] bg-[#FDF7F8] border border-[#EBCFD4] rounded-xl hover:bg-[#FCECEE] cursor-pointer"
          @click="loadLogs(1)"
        >
          {{ isLoading ? 'Loading...' : 'Refresh' }}
        </button>
      </div>
    </div>

    <div
      v-if="errorMsg"
      class="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px]"
    >
      {{ errorMsg }}
    </div>

    <div v-if="isLoading" class="py-6 text-center text-[13px] text-[#6B7280]">
      Loading audit trail...
    </div>
    <div v-else-if="logs.length === 0" class="py-6 text-center text-[13px] text-[#6B7280]">
      No audit log entries match the current filters.
    </div>
    <div v-else class="overflow-x-auto">
      <table class="w-full text-left text-[13px]">
        <thead class="bg-[#F5F6F8] text-[#555555] text-[11.5px] uppercase">
          <tr>
            <th class="px-4 py-2.5">Timestamp</th>
            <th class="px-4 py-2.5">Actor</th>
            <th class="px-4 py-2.5">Action</th>
            <th class="px-4 py-2.5">Target</th>
            <th class="px-4 py-2.5">Remarks</th>
            <th class="px-4 py-2.5">IP</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#EBECEF]">
          <tr v-for="log in logs" :key="log.id">
            <td class="px-4 py-3 text-[#6B7280] whitespace-nowrap">
              {{
                log.created_at
                  ? new Date(log.created_at).toLocaleString(undefined, {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })
                  : '—'
              }}
            </td>
            <td class="px-4 py-3 font-medium">
              {{ log.actor ? `${log.actor.name} (${log.actor.email})` : 'System' }}
            </td>
            <td class="px-4 py-3 font-mono text-[12px] font-semibold text-[#781D2B]">
              {{ log.action }}
            </td>
            <td class="px-4 py-3">
              {{
                log.target_type
                  ? `${log.target_type}${log.target_id ? ` #${log.target_id}` : ''}`
                  : 'System'
              }}
            </td>
            <td class="px-4 py-3 text-[#555555]">{{ log.description }}</td>
            <td class="px-4 py-3 font-mono text-[11.5px] text-[#6B7280] whitespace-nowrap">
              {{ log.ip_address || '—' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div
      v-if="meta.last_page > 1"
      class="pt-2 flex items-center justify-between text-[12.5px] text-[#6B7280]"
    >
      <span>Page {{ meta.current_page }} of {{ meta.last_page }} ({{ meta.total }} entries)</span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="meta.current_page <= 1"
          class="px-3 py-1 rounded-lg border border-[#D1D5DB] disabled:opacity-40 cursor-pointer"
          @click="loadLogs(meta.current_page - 1)"
        >
          Previous
        </button>
        <button
          type="button"
          :disabled="meta.current_page >= meta.last_page"
          class="px-3 py-1 rounded-lg border border-[#D1D5DB] disabled:opacity-40 cursor-pointer"
          @click="loadLogs(meta.current_page + 1)"
        >
          Next
        </button>
      </div>
    </div>
  </section>
</template>
