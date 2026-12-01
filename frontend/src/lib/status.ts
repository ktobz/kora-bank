import { humanize } from './format'

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info'

const SUCCESS = new Set(['posted', 'confirmed', 'active', 'ready', 'verified', 'settled', 'clean', 'trusted'])
const WARNING = new Set([
  'pending',
  'queued',
  'generating',
  'scanning',
  'reviewing',
  'revalidating',
  'awaiting_acceptance',
  'submitting',
  'draft',
  'scheduled',
  'unverified',
])
const DANGER = new Set(['failed', 'frozen', 'rejected', 'reversed', 'error', 'suspended', 'closed', 'infected'])

export function statusTone(status: string | null | undefined): StatusTone {
  if (!status) return 'neutral'
  const normalized = status.toLowerCase()
  if (SUCCESS.has(normalized)) return 'success'
  if (WARNING.has(normalized)) return 'warning'
  if (DANGER.has(normalized)) return 'danger'
  if (normalized === 'cancelled') return 'neutral'
  return 'info'
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown'
  return humanize(status)
}

export function directionTone(direction: 'credit' | 'debit' | string): StatusTone {
  return direction === 'credit' ? 'success' : 'neutral'
}
