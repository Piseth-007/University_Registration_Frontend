import { apiRequest } from './api'
import type { PaginationMeta } from './notificationService'

export interface ContactInquiryPayload {
  full_name: string
  email: string
  phone?: string | null
  subject: string
  message: string
}

export interface ApiSupportTicket {
  id: number
  ticket_number: string
  user_id: number
  application_id: number | null
  category: string
  subject: string
  message: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed' | string
  status_label: string
  staff_reply: string | null
  replied_at: string | null
  created_at: string | null
  user?: { id: number; name: string; email: string } | null
  application?: { id: number; reference_number: string } | null
  responder?: { id: number; name: string } | null
}

export interface ApiNewsArticle {
  id: number
  slug: string
  title: string
  category: string
  summary: string
  content?: string
  image_url: string | null
  author_office: string
  is_featured: boolean
  is_published: boolean
  published_at: string | null
}

export function submitContactInquiryApi(payload: ContactInquiryPayload): Promise<{
  message: string
  data: { id: number; status: string }
}> {
  return apiRequest('/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  })
}

export function fetchSupportTicketsApi(): Promise<{
  message: string
  data: ApiSupportTicket[]
}> {
  return apiRequest('/support-tickets', {
    method: 'GET',
  })
}

export function createSupportTicketApi(payload: {
  category: string
  subject: string
  message: string
  application_id?: number | null
}): Promise<{
  message: string
  data: ApiSupportTicket
}> {
  return apiRequest('/support-tickets', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchAdminSupportTicketsApi(filters?: {
  status?: string
  search?: string
  page?: number
  per_page?: number
}): Promise<{
  message: string
  data: ApiSupportTicket[]
  meta: PaginationMeta
}> {
  const params = new URLSearchParams()
  if (filters?.status && filters.status !== 'ALL') params.set('status', filters.status)
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))
  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest(`/admin/support-tickets${query}`, { method: 'GET' })
}

export function replyAdminSupportTicketApi(
  ticketId: number,
  payload: {
    staff_reply: string
    status?: 'open' | 'in_progress' | 'resolved' | 'closed'
  },
): Promise<{
  message: string
  data: ApiSupportTicket
}> {
  return apiRequest(`/admin/support-tickets/${ticketId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function fetchNewsArticlesApi(filters?: {
  category?: string
  search?: string
  featured?: boolean
  page?: number
  per_page?: number
  include_content?: boolean
  signal?: AbortSignal
}): Promise<{
  message: string
  data: ApiNewsArticle[]
  meta: PaginationMeta
}> {
  const params = new URLSearchParams()
  if (filters?.category && filters.category !== 'ALL' && filters.category !== 'All News') {
    params.set('category', filters.category)
  }
  if (filters?.search?.trim()) params.set('search', filters.search.trim())
  if (filters?.featured) params.set('featured', 'true')
  if (filters?.page) params.set('page', String(filters.page))
  if (filters?.per_page) params.set('per_page', String(filters.per_page))
  if (filters?.include_content) params.set('include_content', '1')

  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest(`/news${query}`, {
    method: 'GET',
    skipAuth: true,
    signal: filters?.signal,
  })
}
