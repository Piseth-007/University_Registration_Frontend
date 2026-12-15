<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import NumberPopIn from '../components/common/NumberPopIn.vue'
import SlidingTabs from '../components/common/SlidingTabs.vue'
import { navigateTo } from '../router'
import { ApiError } from '../services/api'
import {
  fetchAdminSupportTicketsApi,
  replyAdminSupportTicketApi,
  type ApiSupportTicket,
} from '../services/publicContentService'
import {
  officerGlobalSearchQuery,
  triggerOfficerHeaderRefresh,
} from '../stores/officerPortal'

const searchQuery = ref('')
const statusFilter = ref<'ALL' | 'open' | 'in_progress' | 'resolved' | 'closed'>('ALL')

const isLoading = ref(true)
const errorMessage = ref('')
const toastMessage = ref('')
const tickets = ref<ApiSupportTicket[]>([])
const selectedTicket = ref<ApiSupportTicket | null>(null)

const replyText = ref('')
const replyStatus = ref<'open' | 'in_progress' | 'resolved' | 'closed'>('resolved')
const isSending = ref(false)

let searchTimer: ReturnType<typeof setTimeout> | null = null

async function loadTickets(keepId?: number) {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const combinedSearch = searchQuery.value.trim() || officerGlobalSearchQuery.value.trim()
    const res = await fetchAdminSupportTicketsApi({
      status: statusFilter.value,
      search: combinedSearch || undefined,
      per_page: 30,
    })
    tickets.value = res.data
    const target =
      (keepId ? res.data.find((t) => t.id === keepId) : null) || res.data[0] || null
    selectTicket(target)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to load support tickets.'
  } finally {
    isLoading.value = false
  }
}

function selectTicket(ticket: ApiSupportTicket | null) {
  selectedTicket.value = ticket
  replyText.value = ticket?.staff_reply || ''
  replyStatus.value =
    (ticket?.status as 'open' | 'in_progress' | 'resolved' | 'closed') || 'resolved'
}

watch(statusFilter, () => {
  void loadTickets()
})

watch([searchQuery, officerGlobalSearchQuery], () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    void loadTickets()
  }, 300)
})

onMounted(() => {
  void loadTickets()
})

async function handleSendReply() {
  if (!selectedTicket.value || !replyText.value.trim() || isSending.value) return
  isSending.value = true
  errorMessage.value = ''
  try {
    const res = await replyAdminSupportTicketApi(selectedTicket.value.id, {
      staff_reply: replyText.value.trim(),
      status: replyStatus.value,
    })
    selectedTicket.value = res.data
    toastMessage.value = `Reply sent on ${res.data.ticket_number}.`
    setTimeout(() => {
      toastMessage.value = ''
    }, 4000)
    await loadTickets(res.data.id)
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to send support reply.'
  } finally {
    isSending.value = false
  }
}

function ticketBadgeClass(status: string): string {
  switch (status) {
    case 'resolved':
      return 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
    case 'in_progress':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]'
    case 'closed':
      return 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]'
    default:
      return 'bg-[#FDF2F4] text-[#781D2B] border-[#F3D0D6]'
  }
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          Student Helpdesk
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          Student Support Tickets
        </h1>
      </div>
      <div v-if="toastMessage" class="px-4 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[13px] font-semibold">
        {{ toastMessage }}
      </div>
    </section>

    <!-- Filter Bar -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <SlidingTabs
        :model-value="statusFilter"
        indicator-class="bg-[#781D2B] rounded-lg shadow-2xs"
        class="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl border border-[#E2E4E9]"
        role="tablist"
        aria-label="Support Ticket Status Filters"
      >
        <button
          v-for="tab in [
            { id: 'ALL', label: 'All Tickets' },
            { id: 'open', label: 'Open' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'resolved', label: 'Resolved' },
            { id: 'closed', label: 'Closed' },
          ]"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="statusFilter === tab.id"
          :data-tab-active="statusFilter === tab.id ? 'true' : undefined"
          class="t-tab px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer"
          :class="statusFilter === tab.id ? 'text-white' : 'text-[#374151] hover:text-[#111827]'"
          @click="statusFilter = tab.id as typeof statusFilter"
        >
          {{ tab.label }}
        </button>
      </SlidingTabs>
      <input
        v-model="searchQuery"
        type="search"
        placeholder="Search ticket #, subject, student..."
        class="h-10 px-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] sm:w-72 focus:bg-white focus:border-[#781D2B] focus:outline-none"
      />
    </section>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px]"
    >
      {{ errorMessage }}
    </div>

    <section class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Ticket List -->
      <div class="lg:col-span-5 bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[#EBECEF] text-[13.5px] font-bold text-[#252525]">
          Tickets (<NumberPopIn :value="tickets.length" />)
        </div>

        <div v-if="isLoading" class="p-8 text-center text-[13px] text-[#6B7280]">
          Loading support tickets…
        </div>
        <div v-else-if="tickets.length === 0" class="p-8 text-center text-[13px] text-[#6B7280]">
          No support tickets found.
        </div>

        <ul v-else class="divide-y divide-[#EBECEF] max-h-[620px] overflow-y-auto">
          <li
            v-for="ticket in tickets"
            :key="ticket.id"
            class="p-4 cursor-pointer transition-colors"
            :class="selectedTicket?.id === ticket.id ? 'bg-[#FDF7F8] border-l-4 border-l-[#781D2B]' : 'hover:bg-[#FAFAFB]'"
            @click="selectTicket(ticket)"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="font-mono text-[11.5px] font-bold text-[#781D2B]">{{ ticket.ticket_number }}</span>
              <span
                class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border"
                :class="ticketBadgeClass(ticket.status)"
              >
                {{ ticket.status_label }}
              </span>
            </div>
            <p class="text-[13.5px] font-bold text-[#252525] mt-1 line-clamp-1">{{ ticket.subject }}</p>
            <p class="text-[12px] text-[#6B7280] mt-0.5">
              {{ ticket.user?.name || 'Student' }} • {{ ticket.category }}
            </p>
          </li>
        </ul>
      </div>

      <!-- Ticket Detail & Reply -->
      <div class="lg:col-span-7 bg-white rounded-2xl border border-[#E2E4E9] p-6 space-y-5">
        <div v-if="!selectedTicket" class="py-16 text-center text-[13.5px] text-[#6B7280]">
          Select a support ticket to read and reply.
        </div>

        <template v-else>
          <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EBECEF]">
            <div>
              <span class="font-mono text-[12px] font-bold text-[#781D2B]">
                {{ selectedTicket.ticket_number }} • {{ selectedTicket.category }}
              </span>
              <h2 class="text-[18px] font-bold text-[#252525] mt-1">{{ selectedTicket.subject }}</h2>
              <p class="text-[12.5px] text-[#6B7280] mt-0.5">
                From: {{ selectedTicket.user?.name || 'Student' }} ({{ selectedTicket.user?.email }}) •
                {{ formatDate(selectedTicket.created_at) }}
              </p>
            </div>
            <button
              v-if="selectedTicket.application?.id"
              type="button"
              class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#252525] hover:border-[#781D2B] hover:text-[#781D2B] cursor-pointer"
              @click="navigateTo(`/officer-application-detail?id=${selectedTicket.application.id}`)"
            >
              View {{ selectedTicket.application.reference_number }} →
            </button>
          </div>

          <div class="p-4 rounded-xl bg-[#FAFAFB] border border-[#EBECEF] text-[13.5px] text-[#252525] whitespace-pre-line">
            {{ selectedTicket.message }}
          </div>

          <div
            v-if="selectedTicket.staff_reply"
            class="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[13px] text-[#14532D]"
          >
            <p class="font-bold text-[12px] uppercase tracking-wider">Previous Staff Reply</p>
            <p class="mt-1 whitespace-pre-line">{{ selectedTicket.staff_reply }}</p>
            <p class="text-[11px] text-[#166534] mt-2">
              Replied by {{ selectedTicket.responder?.name || 'Staff' }} • {{ formatDate(selectedTicket.replied_at) }}
            </p>
          </div>

          <form class="space-y-3 pt-2 border-t border-[#EBECEF]" @submit.prevent="handleSendReply">
            <div class="flex items-center justify-between gap-3">
              <label class="text-[13px] font-bold text-[#252525]">Official Staff Reply</label>
              <select
                v-model="replyStatus"
                class="h-9 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[12.5px] font-semibold"
              >
                <option value="in_progress">Mark In Progress</option>
                <option value="resolved">Mark Resolved</option>
                <option value="closed">Mark Closed</option>
                <option value="open">Keep Open</option>
              </select>
            </div>
            <textarea
              v-model="replyText"
              rows="4"
              required
              placeholder="Write a clear response for the student..."
              class="w-full p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9] text-[13px] focus:bg-white focus:border-[#781D2B] focus:outline-none"
            ></textarea>
            <div class="flex justify-end">
              <button
                type="submit"
                :disabled="isSending"
                class="px-5 py-2.5 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold hover:bg-[#5E1621] disabled:opacity-50 cursor-pointer"
              >
                {{ isSending ? 'Sending…' : 'Send Reply & Notify Student' }}
              </button>
            </div>
          </form>
        </template>
      </div>
    </section>
  </div>
</template>
