import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../features/notifications/api'
import { queryKeys } from '../../lib/queryKeys'
import { formatRelativeTime } from '../../lib/dates'
import { EmptyState } from '../ui/States'
import { Skeleton } from '../ui/Skeleton'
import { Button } from '../ui/Button'

export function NotificationsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const client = useQueryClient()

  const notifications = useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => fetchNotifications(60),
    enabled: open,
    staleTime: 15_000,
  })

  const markOne = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.notifications })
      void client.invalidateQueries({ queryKey: queryKeys.unreadCount })
    },
  })

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.notifications })
      void client.invalidateQueries({ queryKey: queryKeys.unreadCount })
    },
  })

  useEffect(() => {
    if (!open) return
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <>
      <div className="drawer-overlay" onClick={onClose} role="presentation" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Notifications">
        <div className="drawer__head">
          <div>
            <h2 className="display-md">Notifications</h2>
            <p className="hint" style={{ marginTop: 4 }}>
              Transfer receipts, security alerts and statements.
            </p>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <Button
              variant="ghost"
              size="sm"
              iconLeft={<CheckCheck size={14} />}
              onClick={() => markAll.mutate()}
              loading={markAll.isPending}
              disabled={(notifications.data?.unreadCount ?? 0) === 0}
            >
              Read all
            </Button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close notifications">
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="drawer__body">
          {notifications.isPending ? (
            <div style={{ padding: 22 }} className="stack">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="skeleton-stack">
                  <Skeleton height={12} width="60%" />
                  <Skeleton height={10} width="85%" />
                  <Skeleton height={9} width={90} />
                </div>
              ))}
            </div>
          ) : notifications.isError ? (
            <EmptyState
              title="Could not load notifications"
              description="Check your connection and try again."
              icon={<Bell size={20} />}
              action={
                <Button size="sm" variant="secondary" onClick={() => void notifications.refetch()}>
                  Retry
                </Button>
              }
            />
          ) : (notifications.data?.notifications.length ?? 0) === 0 ? (
            <EmptyState
              title="Nothing new"
              description="We will let you know as soon as something happens on your account."
              icon={<Bell size={20} />}
            />
          ) : (
            notifications.data?.notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                className="notification-item"
                data-unread={notification.readAt === null}
                onClick={() => {
                  if (notification.readAt === null) markOne.mutate(notification.id)
                }}
              >
                <span
                  className={`notification-item__dot ${notification.readAt ? 'notification-item__dot--read' : ''}`}
                  aria-hidden
                />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="notification-item__title">{notification.title}</span>
                  <span className="notification-item__body">{notification.body}</span>
                  <span className="notification-item__time">
                    {formatRelativeTime(notification.createdAt)} · {notification.category}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      </aside>
    </>,
    document.body,
  )
}
