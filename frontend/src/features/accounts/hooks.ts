import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../lib/queryKeys'
import { STALE } from '../../lib/queryClient'
import type { AccountSearch } from '../../lib/filters'
import {
  fetchAccount,
  fetchAccountTransactions,
  fetchAccounts,
  fetchRecentTransactions,
} from './api'

export function useAccountsQuery() {
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: fetchAccounts,
    staleTime: STALE.balancesAndStatus,
  })
}

export function useAccountQuery(accountId: string) {
  return useQuery({
    queryKey: queryKeys.account(accountId),
    queryFn: () => fetchAccount(accountId),
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useAccountTransactionsQuery(accountId: string, filters: AccountSearch) {
  return useQuery({
    queryKey: queryKeys.accountTransactions(accountId, filters),
    queryFn: () => fetchAccountTransactions(accountId, filters),
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: (previous) => previous,
  })
}

export function useRecentTransactionsQuery(limit = 8) {
  return useQuery({
    queryKey: queryKeys.recentTransactions(limit),
    queryFn: () => fetchRecentTransactions(limit),
    staleTime: STALE.balancesAndStatus,
  })
}
