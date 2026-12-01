import type { ReactNode } from 'react'
import { AlertCircle, Inbox, RefreshCw, WifiOff } from 'lucide-react'
import { Button } from './Button'

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon">{icon ?? <Inbox size={21} />}</span>
      <h3 className="empty-state__title">{title}</h3>
      {description ? <p className="empty-state__desc">{description}</p> : null}
      {action}
    </div>
  )
}

export function ErrorState({
  title = 'We hit a snag',
  message,
  onRetry,
  code,
}: {
  title?: string
  message?: string
  onRetry?: () => void
  code?: string
}) {
  return (
    <div className="error-state" role="alert">
      <span className="error-state__icon">
        <AlertCircle size={22} />
      </span>
      <h3 className="error-state__title">{title}</h3>
      <p className="empty-state__desc">
        {message ?? 'Something went wrong while loading this view. Your money is safe.'}
      </p>
      {code ? <span className="mono tiny faint">Error code: {code}</span> : null}
      {onRetry ? (
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw size={14} />} onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  )
}

export function OfflineBanner() {
  return (
    <div className="offline-banner" role="status">
      <WifiOff size={16} />
      <span>
        You are offline. Showing the last known data — balances and transfers will resume when you
        reconnect.
      </span>
    </div>
  )
}
