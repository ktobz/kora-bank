export const DATE_RANGES = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '1y', label: '1 year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom' },
] as const

export type DateRangeValue = (typeof DATE_RANGES)[number]['value']

export interface AccountSearch {
  dateRange: DateRangeValue
  from?: string
  to?: string
  category: string
  type: 'all' | 'credit' | 'debit'
  status: 'all' | 'pending' | 'posted' | 'failed' | 'reversed'
  q: string
  sort: 'newest' | 'oldest'
  page: number
  perPage: number
}

export const DEFAULT_ACCOUNT_SEARCH: AccountSearch = {
  dateRange: '30d',
  category: 'all',
  type: 'all',
  status: 'all',
  q: '',
  sort: 'newest',
  page: 1,
  perPage: 20,
}

const RANGE_SET = new Set(DATE_RANGES.map((range) => range.value))

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

function positiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) return fallback
  return Math.min(Math.floor(parsed), max)
}

export function validateAccountSearch(raw: Record<string, unknown>): AccountSearch {
  const rangeCandidate = str(raw.dateRange)
  const dateRange: DateRangeValue =
    rangeCandidate && RANGE_SET.has(rangeCandidate as DateRangeValue)
      ? (rangeCandidate as DateRangeValue)
      : DEFAULT_ACCOUNT_SEARCH.dateRange

  const type = str(raw.type)
  const status = str(raw.status)

  return {
    dateRange,
    from: str(raw.from),
    to: str(raw.to),
    category: str(raw.category) ?? 'all',
    type: type === 'credit' || type === 'debit' ? type : 'all',
    status:
      status === 'pending' || status === 'posted' || status === 'failed' || status === 'reversed'
        ? status
        : 'all',
    q: str(raw.q) ?? '',
    sort: str(raw.sort) === 'oldest' ? 'oldest' : 'newest',
    page: positiveInt(raw.page, 1, 10_000),
    perPage: positiveInt(raw.perPage, 20, 100),
  }
}

export interface InsightsSearch {
  range: 7 | 30 | 90 | 365
}

export function validateInsightsSearch(raw: Record<string, unknown>): InsightsSearch {
  const parsed = Number(raw.range)
  return {
    range: parsed === 7 || parsed === 90 || parsed === 365 ? parsed : 30,
  }
}

export type SettingsTab = 'profile' | 'security' | 'notifications' | 'audit' | 'devices'

export interface SettingsSearch {
  tab: SettingsTab
}

export function validateSettingsSearch(raw: Record<string, unknown>): SettingsSearch {
  const tab = str(raw.tab)
  const allowed: SettingsTab[] = ['profile', 'security', 'notifications', 'audit', 'devices']
  return { tab: allowed.includes(tab as SettingsTab) ? (tab as SettingsTab) : 'profile' }
}

export interface SignInSearch {
  redirect?: string
}

export function validateSignInSearch(raw: Record<string, unknown>): SignInSearch {
  const redirect = str(raw.redirect)
  return {
    redirect: redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : undefined,
  }
}

export interface TransfersSearch {
  beneficiaryId?: string
  sourceAccountId?: string
}

export function validateTransfersSearch(raw: Record<string, unknown>): TransfersSearch {
  return {
    beneficiaryId: str(raw.beneficiaryId),
    sourceAccountId: str(raw.sourceAccountId),
  }
}

export interface StatementsSearch {
  accountId?: string
  period?: string
}

export function validateStatementsSearch(raw: Record<string, unknown>): StatementsSearch {
  return {
    accountId: str(raw.accountId),
    period: str(raw.period),
  }
}
