<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ModalTransition from '../components/common/ModalTransition.vue'
import NumberPopIn from '../components/common/NumberPopIn.vue'
import SlidingTabs from '../components/common/SlidingTabs.vue'
import { formatLocaleDateTime, t } from '../i18n'
import { navigateTo } from '../router'
import { ApiError } from '../services/api'
import {
  broadcastAnnouncementApi,
  deleteNotificationApi,
  fetchNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  type ApiPortalNotification,
} from '../services/notificationService'
import { assignedStaffFaculty } from '../stores/auth'
import {
  officerGlobalSearchQuery,
  triggerOfficerHeaderRefresh,
} from '../stores/officerPortal'

const activeFilter = ref<'all' | 'unread'>('all')
const isLoading = ref(true)
const errorMessage = ref('')
const toastMessage = ref('')
const notifications = ref<ApiPortalNotification[]>([])

// Broadcast Announcement Modal
const broadcastOpen = ref(false)
const isBroadcasting = ref(false)
const broadcastTitle = ref('')
const broadcastShortDesc = ref('')
const broadcastFullMsg = ref('')
const broadcastCategory = ref<'announcement' | 'admission' | 'examination' | 'results'>('announcement')

function showToast(msg: string) {
  toastMessage.value = msg
  setTimeout(() => {
    if (toastMessage.value === msg) toastMessage.value = ''
  }, 4500)
}

async function loadNotifications() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const res = await fetchNotificationsApi({ per_page: 50 })
    notifications.value = res.data
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to load staff notifications.'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadNotifications()
})

const unreadCount = computed(() => notifications.value.filter((n) => n.unread).length)

const filteredNotifications = computed(() => {
  const q = officerGlobalSearchQuery.value.trim().toLowerCase()
  return notifications.value.filter((n) => {
    if (activeFilter.value === 'unread' && !n.unread) return false
    if (!q) return true
    return (
      n.title.toLowerCase().includes(q) ||
      n.short_description.toLowerCase().includes(q) ||
      n.full_message.toLowerCase().includes(q)
    )
  })
})

async function handleMarkRead(item: ApiPortalNotification) {
  if (!item.unread) return
  try {
    await markNotificationReadApi(item.id)
    item.unread = false
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to mark notification as read.'
  }
}

async function handleMarkAllRead() {
  try {
    await markAllNotificationsReadApi()
    notifications.value.forEach((n) => {
      n.unread = false
    })
    showToast('All notifications marked as read.')
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to mark all as read.'
  }
}

async function handleDelete(item: ApiPortalNotification) {
  try {
    await deleteNotificationApi(item.id)
    notifications.value = notifications.value.filter((n) => n.id !== item.id)
    triggerOfficerHeaderRefresh()
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to delete notification.'
  }
}

async function submitBroadcast() {
  if (!broadcastTitle.value.trim() || !broadcastFullMsg.value.trim() || isBroadcasting.value) return
  isBroadcasting.value = true
  errorMessage.value = ''
  try {
    const res = await broadcastAnnouncementApi({
      title: broadcastTitle.value.trim(),
      short_description:
        broadcastShortDesc.value.trim() || broadcastFullMsg.value.trim().slice(0, 140),
      full_message: broadcastFullMsg.value.trim(),
      category: broadcastCategory.value,
      sender_office: `Admissions Office — ${assignedStaffFaculty.value}`,
    })
    broadcastOpen.value = false
    broadcastTitle.value = ''
    broadcastShortDesc.value = ''
    broadcastFullMsg.value = ''
    showToast(`Announcement sent to ${res.data.recipients_count} student(s).`)
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError ? error.message : 'Unable to broadcast announcement.'
  } finally {
    isBroadcasting.value = false
  }
}

function openAction(item: ApiPortalNotification) {
  if (item.unread) void handleMarkRead(item)
  if (item.related_application_id) {
    navigateTo(`/officer-application-detail?id=${item.related_application_id}`)
    return
  }
  navigateTo('/officer-applications')
}

function formatDate(iso: string | null | undefined): string {
  return formatLocaleDateTime(iso, { dateStyle: 'medium', timeStyle: 'short' }, t('Recently'))
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-[#781D2B]">
          Communications • {{ assignedStaffFaculty }}
        </p>
        <h1 class="text-[22px] sm:text-[26px] font-bold text-[#252525] mt-1">
          Staff Notifications &amp; Broadcasts
        </h1>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="h-10 px-4 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold hover:bg-[#5E1621] cursor-pointer"
          @click="broadcastOpen = true"
        >
          + Broadcast Announcement
        </button>
      </div>
    </section>

    <div v-if="toastMessage" class="px-5 py-3.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#166534] text-[13px] font-semibold">
      {{ toastMessage }}
    </div>

    <div
      v-if="errorMessage"
      class="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl px-5 py-3.5 text-[13px]"
    >
      {{ errorMessage }}
    </div>

    <!-- Filter & Mark All Read Bar -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] p-4 flex flex-wrap items-center justify-between gap-3">
      <SlidingTabs
        :model-value="activeFilter"
        indicator-class="bg-[#781D2B] rounded-lg shadow-2xs"
        class="inline-flex items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl border border-[#E2E4E9]"
      >
        <button
          type="button"
          :data-tab-active="activeFilter === 'all' ? 'true' : undefined"
          class="t-tab px-4 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer"
          :class="activeFilter === 'all' ? 'text-white' : 'text-[#374151] hover:text-[#111827]'"
          @click="activeFilter = 'all'"
        >
          All (<NumberPopIn :value="notifications.length" />)
        </button>
        <button
          type="button"
          :data-tab-active="activeFilter === 'unread' ? 'true' : undefined"
          class="t-tab px-4 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer"
          :class="activeFilter === 'unread' ? 'text-white' : 'text-[#374151] hover:text-[#111827]'"
          @click="activeFilter = 'unread'"
        >
          Unread (<NumberPopIn :value="unreadCount" />)
        </button>
      </SlidingTabs>

      <button
        v-if="unreadCount > 0"
        type="button"
        class="px-3.5 py-2 rounded-xl border border-[#E2E4E9] text-[12.5px] font-semibold text-[#781D2B] hover:bg-[#FDF2F4] cursor-pointer"
        @click="handleMarkAllRead"
      >
        Mark All as Read
      </button>
    </section>

    <!-- Notifications List -->
    <section class="bg-white rounded-2xl border border-[#E2E4E9] overflow-hidden">
      <div v-if="isLoading" class="p-10 text-center text-[13.5px] text-[#6B7280]">
        Loading notifications…
      </div>
      <div v-else-if="filteredNotifications.length === 0" class="p-10 text-center text-[13.5px] text-[#6B7280]">
        No notifications in this view.
      </div>

      <ul v-else class="divide-y divide-[#EBECEF]">
        <li
          v-for="item in filteredNotifications"
          :key="item.id"
          class="p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
          :class="item.unread ? 'bg-[#FDFBFC]' : 'bg-white'"
        >
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span v-if="item.unread" class="w-2 h-2 rounded-full bg-[#781D2B] shrink-0"></span>
              <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#F3F4F6] text-[#374151]">
                {{ item.category_label }}
              </span>
              <span class="text-[11.5px] text-[#6B7280]">{{ formatDate(item.created_at) }}</span>
            </div>
            <h2 class="text-[14.5px] font-bold text-[#252525]">{{ item.title }}</h2>
            <p class="text-[13px] text-[#374151] whitespace-pre-line">
              {{ item.full_message || item.short_description }}
            </p>
            <p class="text-[11.5px] text-[#6B7280]">From: {{ item.sender_office }}</p>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              v-if="item.unread"
              type="button"
              class="px-3 py-1.5 rounded-xl border border-[#E2E4E9] text-[12px] font-semibold text-[#252525] hover:bg-[#F5F6F8] cursor-pointer"
              @click="handleMarkRead(item)"
            >
              Mark Read
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-xl bg-[#781D2B] text-white text-[12px] font-semibold hover:bg-[#5E1621] cursor-pointer"
              @click="openAction(item)"
            >
              {{ item.related_application_id ? 'Open Dossier →' : 'Open Queue →' }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1.5 rounded-xl text-[12px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
              @click="handleDelete(item)"
            >
              Delete
            </button>
          </div>
        </li>
      </ul>
    </section>

    <!-- Broadcast Announcement Modal -->
    <ModalTransition>
      <div
        v-if="broadcastOpen"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        @click.self="broadcastOpen = false"
      >
        <form
          class="t-modal-panel bg-white rounded-2xl border border-[#E2E4E9] shadow-xl w-full max-w-lg p-6 space-y-4"
          @submit.prevent="submitBroadcast"
        >
        <div>
          <h3 class="text-[17px] font-bold text-[#252525]">Broadcast Student Announcement</h3>
          <p class="text-[12.5px] text-[#6B7280] mt-0.5">
            Automatically targets applicants within your assigned faculty ({{ assignedStaffFaculty }}).
          </p>
        </div>

        <div class="space-y-3 text-[13px]">
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Category</label>
            <select v-model="broadcastCategory" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]">
              <option value="announcement">General Announcement</option>
              <option value="admission">Admission Update</option>
              <option value="examination">Examination Notice</option>
              <option value="results">Results Notice</option>
            </select>
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Title *</label>
            <input v-model="broadcastTitle" required placeholder="e.g. Entrance Exam Room Schedule Updated" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Short Summary</label>
            <input v-model="broadcastShortDesc" placeholder="Brief one-line preview (optional)" class="w-full h-10 px-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]" />
          </div>
          <div>
            <label class="block text-[12px] font-semibold text-[#374151] mb-1">Full Message *</label>
            <textarea v-model="broadcastFullMsg" required rows="4" placeholder="Write the full announcement..." class="w-full p-3 rounded-xl bg-[#F5F6F8] border border-[#E2E4E9]"></textarea>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="px-4 py-2 rounded-xl border border-[#E2E4E9] text-[13px] font-semibold cursor-pointer" @click="broadcastOpen = false">
            Cancel
          </button>
          <button type="submit" :disabled="isBroadcasting" class="px-4 py-2 rounded-xl bg-[#781D2B] text-white text-[13px] font-semibold cursor-pointer">
            {{ isBroadcasting ? 'Sending…' : 'Send Broadcast' }}
          </button>
        </div>
        </form>
      </div>
    </ModalTransition>
  </div>
</template>
