import { api } from '../../lib/api'
import type { AccountSearch } from '../../lib/filters'
import type { Account, AccountsResponse, TransactionsResponse, Transaction } from '../../types'

export function fetchAccounts(): Promise<AccountsResponse> {
  return api.get<AccountsResponse>('/accounts')
}

export function fetchAccount(accountId: string): Promise<{ account: Account }> {
  return api.get<{ account: Account }>(`/accounts/${accountId}`, undefined, { retryOn401: true })
}

export function fetchAccountTransactions(
  accountId: string,
  filters: AccountSearch,
): Promise<TransactionsResponse> {
  return api.get<TransactionsResponse>(`/accounts/${accountId}/transactions`, {
    dateRange: filters.dateRange,
    from: filters.from,
    to: filters.to,
    category: filters.category,
    type: filters.type,
    status: filters.status,
    q: filters.q,
    sort: filters.sort,
    page: filters.page,
    perPage: filters.perPage,
  })
}

export function fetchRecentTransactions(limit = 8): Promise<{ data: Transaction[] }> {
  return api.get<{ data: Transaction[] }>('/transactions/recent', { limit })
}
