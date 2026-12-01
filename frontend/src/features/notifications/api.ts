import { api } from '../../lib/api'
import type { NotificationItem } from '../../types'

export function fetchNotifications(limit = 40): Promise<{
  notifications: NotificationItem[]
  unreadCount: number
}> {
  return api.get<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications', { limit })
}

export function fetchUnreadCount(): Promise<{ unreadCount: number }> {
  return api.get<{ unreadCount: number }>('/notifications/unread-count')
}

export function markNotificationRead(id: string): Promise<{ unreadCount: number }> {
  return api.post<{ unreadCount: number }>(`/notifications/${id}/read`)
}

export function markAllNotificationsRead(): Promise<{ unreadCount: number }> {
  return api.post<{ unreadCount: number }>('/notifications/read-all')
}
