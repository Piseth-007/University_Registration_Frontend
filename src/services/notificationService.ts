import { apiRequest } from './api'

export interface ApiPortalNotification {
  id: number
  category: 'admission' | 'documents' | 'examination' | 'results' | 'announcement' | string
  category_label: string
  title: string
  short_description: string
  full_message: string
  sender_office: string
  related_application_id: number | null
  related_application_reference: string | null
  action_label: string | null
  action_route: string | null
  unread: boolean
  read_at: string | null
  created_at: string | null
}

export interface NotificationSummary {
  total: number
  unread_count: number
  by_category: {
    admission: number
    documents: number
    examination: number
    results: number
    announcement: number
  }
}

export interface PaginationMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface NotificationListResponse {
  message: string
  summary: NotificationSummary
  data: ApiPortalNotification[]
  meta: PaginationMeta
}

export interface NotificationFilterParams {
  category?: string
  unread?: boolean
  search?: string
  page?: number
  per_page?: number
}

export interface BroadcastAnnouncementPayload {
  title: string
  short_description: string
  full_message: string
  category?: 'admission' | 'documents' | 'examination' | 'results' | 'announcement'
  sender_office?: string
  action_label?: string
  action_route?: string
  faculty_id?: number
  user_ids?: number[]
}

export function fetchNotificationsApi(
  filters?: NotificationFilterParams,
): Promise<NotificationListResponse> {
  const params = new URLSearchParams()
  if (filters?.category && filters.category !== 'ALL' && filters.category !== 'All') {
    params.set('category', filters.category)
  }
  if (filters?.unread !== undefined) {
    params.set('unread', String(filters.unread))
  }
  if (filters?.search?.trim()) {
    params.set('search', filters.search.trim())
  }
  if (filters?.page) {
    params.set('page', String(filters.page))
  }
  if (filters?.per_page) {
    params.set('per_page', String(filters.per_page))
  }

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<NotificationListResponse>(`/notifications${query}`, {
    method: 'GET',
  })
}

export function fetchNotificationByIdApi(
  id: number,
): Promise<{ message: string; data: ApiPortalNotification }> {
  return apiRequest<{ message: string; data: ApiPortalNotification }>(`/notifications/${id}`, {
    method: 'GET',
  })
}

export function markNotificationReadApi(
  id: number,
): Promise<{ message: string; data: ApiPortalNotification }> {
  return apiRequest<{ message: string; data: ApiPortalNotification }>(
    `/notifications/${id}/read`,
    {
      method: 'PATCH',
    },
  )
}

export function markAllNotificationsReadApi(): Promise<{
  message: string
  data: { updated_count: number }
}> {
  return apiRequest<{ message: string; data: { updated_count: number } }>(
    '/notifications/read-all',
    {
      method: 'PATCH',
    },
  )
}

export function deleteNotificationApi(id: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/notifications/${id}`, {
    method: 'DELETE',
  })
}

export function broadcastAnnouncementApi(payload: BroadcastAnnouncementPayload): Promise<{
  message: string
  data: { recipients_count: number; category: string; title: string }
}> {
  return apiRequest<{
    message: string
    data: { recipients_count: number; category: string; title: string }
  }>('/admin/notifications/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
