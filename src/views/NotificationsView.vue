<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import NotificationDetailPanelAndDeleteModal from '../components/notifications/NotificationDetailPanelAndDeleteModal.vue'
import NotificationFiltersAndList from '../components/notifications/NotificationFiltersAndList.vue'
import NotificationHeaderAndSummaryCards from '../components/notifications/NotificationHeaderAndSummaryCards.vue'
import { createInitialPortalNotifications } from '../data/notificationsPageData'
import {
  deleteNotificationApi,
  fetchNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  type ApiPortalNotification,
} from '../services/notificationService'
import type {
  PortalNotificationCategory,
  PortalNotificationFilterTab,
  PortalNotificationItem,
} from '../types/admissions'

const searchQuery = ref('')

const pageTitle = ref('Notifications')
const pageSubtitle = ref(
  'Stay updated with important university announcements and application activities.',
)
const emptyHeading = ref('No Notifications Yet')
const emptyMessage = ref('University updates will appear here.')

const notifications = ref<PortalNotificationItem[]>(createInitialPortalNotifications())
const activeCategory = ref<PortalNotificationFilterTab>('All')
const selectedNotificationId = ref<string | null>('notif-01')
const pendingDeleteItem = ref<PortalNotificationItem | null>(null)
const isEmptyDemo = ref(false)
const inlineEditEnabled = ref(false)

function mapApiNotification(item: ApiPortalNotification): PortalNotificationItem {
  const categoryMap: Record<string, PortalNotificationCategory> = {
    admission: 'Admission',
    documents: 'Documents',
    examination: 'Examination',
    results: 'Results',
    announcement: 'University Announcements',
  }
  const createdDate = item.created_at ? new Date(item.created_at) : null
  const formattedDate = createdDate
    ? createdDate.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Recently'

  return {
    id: String(item.id),
    category: categoryMap[item.category] ?? 'Admission',
    title: item.title,
    shortDescription: item.short_description,
    fullMessage: item.full_message,
    dateTime: formattedDate,
    publicationDate: createdDate ? createdDate.toLocaleDateString() : formattedDate,
    unread: item.unread,
    relatedApplicationReference: item.related_application_reference ?? undefined,
    senderOffice: item.sender_office,
    actionLabel: item.action_label ?? 'View Application',
    actionRoute: item.action_route ?? '/application-status',
  }
}

async function loadNotifications() {
  try {
    const res = await fetchNotificationsApi({ per_page: 50 })
    notifications.value = res.data.map(mapApiNotification)
    selectedNotificationId.value = notifications.value[0]?.id ?? null
  } catch {
    // Keep fallback sample notifications when backend is unreachable
  }
}

onMounted(() => {
  void loadNotifications()
})

const totalCount = computed(() => notifications.value.length)
const unreadCount = computed(() => notifications.value.filter((n) => n.unread).length)
const readCount = computed(() => notifications.value.filter((n) => !n.unread).length)

const filteredNotifications = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return notifications.value.filter((item) => {
    const matchesCategory =
      activeCategory.value === 'All' || item.category === activeCategory.value
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.shortDescription.toLowerCase().includes(q) ||
      item.fullMessage.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.relatedApplicationReference ?? '').toLowerCase().includes(q)

    return matchesCategory && matchesSearch
  })
})

const selectedItem = computed<PortalNotificationItem | null>(() => {
  if (isEmptyDemo.value || notifications.value.length === 0) return null
  return (
    notifications.value.find((n) => n.id === selectedNotificationId.value) ??
    notifications.value[0] ??
    null
  )
})

function handleViewDetails(item: PortalNotificationItem) {
  selectedNotificationId.value = item.id
  if (item.unread) {
    item.unread = false
    const numericId = Number(item.id)
    if (!Number.isNaN(numericId)) {
      void markNotificationReadApi(numericId).catch(() => {})
    }
  }
}

function handleToggleRead(id: string) {
  const target = notifications.value.find((n) => n.id === id)
  if (!target) return
  target.unread = !target.unread
  if (!target.unread) {
    const numericId = Number(id)
    if (!Number.isNaN(numericId)) {
      void markNotificationReadApi(numericId).catch(() => {})
    }
  }
}

function handleMarkAllRead() {
  notifications.value.forEach((n) => {
    n.unread = false
  })
  void markAllNotificationsReadApi().catch(() => {})
}

function handleRequestDelete(item: PortalNotificationItem) {
  pendingDeleteItem.value = item
}

function handleConfirmDelete() {
  if (!pendingDeleteItem.value) return
  const deletedId = pendingDeleteItem.value.id
  notifications.value = notifications.value.filter((n) => n.id !== deletedId)
  pendingDeleteItem.value = null

  const numericId = Number(deletedId)
  if (!Number.isNaN(numericId)) {
    void deleteNotificationApi(numericId).catch(() => {})
  }

  if (selectedNotificationId.value === deletedId) {
    selectedNotificationId.value = notifications.value[0]?.id ?? null
  }
}

function handleRestoreSamples() {
  isEmptyDemo.value = false
  activeCategory.value = 'All'
  searchQuery.value = ''
  notifications.value = createInitialPortalNotifications()
  selectedNotificationId.value = 'notif-01'
}

</script>

<template>
  <div class="bg-[#F5F6F8] text-[#252525] py-8">
    <main class="container-layout space-y-6">
        <!-- 2 & 3. Page Header + Notification Summary Cards (Total, Unread, Read) -->
        <NotificationHeaderAndSummaryCards
          v-model:page-title="pageTitle"
          v-model:page-subtitle="pageSubtitle"
          :total-count="totalCount"
          :unread-count="unreadCount"
          :read-count="readCount"
          :is-empty-demo="isEmptyDemo"
          :inline-edit-enabled="inlineEditEnabled"
          @mark-all-read="handleMarkAllRead"
          @toggle-empty-demo="isEmptyDemo = $event"
          @restore-samples="handleRestoreSamples"
          @toggle-inline-edit="inlineEditEnabled = !inlineEditEnabled"
        />

        <!-- 4, 5, 6, 7 & 8. Two-Column Desktop Layout: Filters & Notification List (8 cols) + Detail Panel (4 cols) -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Left / Main Column (8 columns): Category Filters + Search + Notification List / Empty State -->
          <div class="xl:col-span-8">
            <NotificationFiltersAndList
              :notifications="notifications"
              :filtered-notifications="filteredNotifications"
              v-model:active-category="activeCategory"
              v-model:search-query="searchQuery"
              v-model:empty-heading="emptyHeading"
              v-model:empty-message="emptyMessage"
              :selected-notification-id="selectedItem?.id ?? null"
              :is-empty-demo="isEmptyDemo"
              :inline-edit-enabled="inlineEditEnabled"
              @view-details="handleViewDetails"
              @toggle-read="handleToggleRead"
              @request-delete="handleRequestDelete"
              @restore-samples="handleRestoreSamples"
            />
          </div>

          <!-- Right Column (4 columns): Notification Detail Panel & Delete Confirmation Modal -->
          <div class="xl:col-span-4 xl:sticky xl:top-24">
            <NotificationDetailPanelAndDeleteModal
              :selected-item="selectedItem"
              :pending-delete-item="pendingDeleteItem"
              :inline-edit-enabled="inlineEditEnabled"
              @toggle-read="handleToggleRead"
              @request-delete="handleRequestDelete"
              @cancel-delete="pendingDeleteItem = null"
              @confirm-delete="handleConfirmDelete"
            />
          </div>
        </div>
          </main>
  </div>
</template>
