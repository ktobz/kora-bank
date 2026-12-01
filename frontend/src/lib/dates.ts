export const DISPLAY_TIMEZONE = 'Africa/Lagos'
export const DISPLAY_TIMEZONE_LABEL = 'WAT'

function toDate(value: string | number | Date): Date {
  return value instanceof Date ? value : new Date(value)
}

export function formatDateTime(iso: string | Date, timeZone: string = DISPLAY_TIMEZONE): string {
  const date = toDate(iso)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).format(date)
}

export function formatDate(iso: string | Date, timeZone: string = DISPLAY_TIMEZONE): string {
  const date = toDate(iso)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatTime(iso: string | Date, timeZone: string = DISPLAY_TIMEZONE): string {
  const date = toDate(iso)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).format(date)
}

export function formatDayLabel(iso: string | Date, timeZone: string = DISPLAY_TIMEZONE): string {
  const date = toDate(iso)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatMonth(period: string): string {
  const date = new Date(`${period}-01T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return period

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function formatRelativeTime(iso: string | Date, now: number = Date.now()): string {
  const date = toDate(iso)
  if (Number.isNaN(date.getTime())) return '—'

  const diffSeconds = Math.round((now - date.getTime()) / 1000)

  if (diffSeconds < 45) return 'Just now'
  if (diffSeconds < 3_600) return `${Math.max(1, Math.round(diffSeconds / 60))}m ago`
  if (diffSeconds < 86_400) return `${Math.round(diffSeconds / 3_600)}h ago`
  if (diffSeconds < 604_800) return `${Math.round(diffSeconds / 86_400)}d ago`

  return formatDate(date)
}

/** Converts an ISO instant into a value for <input type="datetime-local"> in WAT. */
export function isoToWatInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: DISPLAY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).formatToParts(date)

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'

  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

/** Interprets a datetime-local value as West Africa Time (UTC+1) and returns a UTC ISO string. */
export function watInputToUtcIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return null

  const normalized = value.length === 16 ? `${value}:00` : value
  const date = new Date(`${normalized}+01:00`)

  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function greetingFor(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: DISPLAY_TIMEZONE,
      hour: '2-digit',
      hour12: false,
      hourCycle: 'h23',
    }).format(date),
  )

  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
