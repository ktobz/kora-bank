import type { AccountSearch } from './filters'

export const queryKeys = {
  accounts: ['accounts'] as const,
  account: (accountId: string) => ['accounts', accountId] as const,
  accountTransactions: (accountId: string, filters: AccountSearch) =>
    ['accounts', accountId, 'transactions', filters] as const,
  recentTransactions: (limit: number) => ['transactions', 'recent', limit] as const,
  profile: ['profile'] as const,
  beneficiaries: ['beneficiaries'] as const,
  banks: ['meta', 'banks'] as const,
  transfers: (status?: string) => ['transfers', status ?? 'all'] as const,
  transfer: (transferId: string) => ['transfers', 'detail', transferId] as const,
  cards: ['cards'] as const,
  statements: ['statements'] as const,
  notifications: ['notifications'] as const,
  unreadCount: ['notifications', 'unread'] as const,
  insights: (range: number) => ['insights', range] as const,
  settings: ['settings'] as const,
  auditLogs: ['settings', 'audit-logs'] as const,
  onboarding: ['onboarding'] as const,
}
