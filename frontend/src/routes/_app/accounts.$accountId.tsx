import { useEffect, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowLeftRight, Filter, RotateCcw, Search, Send } from 'lucide-react'
import { useAccountQuery, useAccountTransactionsQuery } from '../../features/accounts/hooks'
import { validateAccountSearch } from '../../lib/filters'
import type { AccountSearch } from '../../lib/filters'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { formatNaira } from '../../lib/money'
import { formatDateTime } from '../../lib/dates'
import { AccountDetailSkeleton, TransactionRowsSkeleton } from '../../components/data/Skeletons'
import { TransactionList } from '../../components/data/TransactionList'
import { ErrorState } from '../../components/ui/States'
import { AccountNumber } from '../../components/ui/AccountNumber'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'

export const Route = createFileRoute('/_app/accounts/$accountId')({
  validateSearch: validateAccountSearch,
  component: AccountDetailPage,
})

const CATEGORIES = [
  ['all', 'All categories'],
  ['transfers', 'Transfers'],
  ['income', 'Income'],
  ['groceries', 'Groceries'],
  ['dining', 'Dining'],
  ['transport', 'Transport'],
  ['shopping', 'Shopping'],
  ['utilities', 'Utilities'],
  ['housing', 'Housing'],
  ['health', 'Health'],
  ['subscriptions', 'Subscriptions'],
  ['card', 'Card'],
  ['fees', 'Fees'],
  ['savings', 'Savings'],
] as const

function AccountDetailPage() {
  const { accountId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const account = useAccountQuery(accountId)
  const transactions = useAccountTransactionsQuery(accountId, search)

  const [queryInput, setQueryInput] = useState(search.q)
  const debouncedQuery = useDebouncedValue(queryInput, 380)

  useEffect(() => {
    setQueryInput(search.q)
  }, [search.q])

  useEffect(() => {
    if (debouncedQuery !== search.q) {
      void navigate({ search: (prev) => ({ ...prev, q: debouncedQuery, page: 1 }), replace: true })
    }
  }, [debouncedQuery, search.q, navigate])

  const update = (patch: Partial<AccountSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }), replace: true })
  }

  if (account.isPending) return <AccountDetailSkeleton />

  if (account.isError || !account.data) {
    return (
      <div className="content">
        <ErrorState
          title="Account unavailable"
          message={account.error instanceof Error ? account.error.message : 'We could not load this account.'}
          onRetry={() => void account.refetch()}
        />
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Link to="/overview" className="btn btn--secondary btn--sm">
            <ArrowLeft size={14} /> Back to overview
          </Link>
        </div>
      </div>
    )
  }

  const data = account.data.account
  const summary = transactions.data?.summary

  return (
    <div className="content">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Link to="/overview" className="auth-back">
          <ArrowLeft size={14} />
          Overview
        </Link>
        <div className="row" style={{ gap: 8 }}>
          <Link to="/transfers" search={{}} className="btn btn--secondary btn--sm">
            <Send size={14} />
            Send
          </Link>
          <Link
            to="/transfers"
            search={{ sourceAccountId: accountId }}
            className="btn btn--primary btn--sm"
          >
            <ArrowLeftRight size={14} />
            Transfer from this account
          </Link>
        </div>
      </div>

      <header className="account-head">
        <div className="stack-sm">
          <div className="row" style={{ gap: 10 }}>
            <span className="eyebrow">{data.type === 'savings' ? 'Savings account' : 'Current account'}</span>
            <Badge tone={data.status === 'active' ? 'success' : 'danger'} dot>
              {data.status}
            </Badge>
          </div>
          <h1 className="page-title">{data.name}</h1>
          <div className="row-wrap small muted">
            <AccountNumber number={data.number} />
            <span aria-hidden>·</span>
            <span>{data.currency}</span>
            <span aria-hidden>·</span>
            <span>Opened {formatDateTime(data.openedAt ?? new Date().toISOString()).split(',')[0]}</span>
          </div>
        </div>

        <div className="account-head__stats">
          <div className="account-head__balance">
            <span className="eyebrow">Available</span>
            <span className="display-md tnum">{formatNaira(data.availableBalanceMinor)}</span>
          </div>
          <div className="micro-stat">
            <span className="micro-stat__label">Ledger</span>
            <span className="micro-stat__value">{formatNaira(data.ledgerBalanceMinor)}</span>
          </div>
          <div className="micro-stat">
            <span className="micro-stat__label">Pending holds</span>
            <span className="micro-stat__value text-amber">{formatNaira(data.pendingHoldsMinor)}</span>
          </div>
          {data.interestBps > 0 ? (
            <div className="micro-stat">
              <span className="micro-stat__label">Interest</span>
              <span className="micro-stat__value">{(data.interestBps / 100).toFixed(2)}% p.a.</span>
            </div>
          ) : null}
        </div>
      </header>

      <div className="card">
        <div className="filter-bar">
          <div className="search">
            <Search size={15} />
            <input
              className="input"
              placeholder="Search description, reference, recipient…"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              aria-label="Search transactions"
            />
          </div>

          <div className="filter-bar__group">
            <Filter size={14} style={{ color: 'var(--slate)' }} />
            <select
              className="select"
              value={search.dateRange}
              onChange={(event) => update({ dateRange: event.target.value as AccountSearch['dateRange'] })}
              aria-label="Date range"
            >
              <option value="7d">7 days</option>
              <option value="30d">30 days</option>
              <option value="90d">90 days</option>
              <option value="1y">1 year</option>
              <option value="all">All time</option>
              <option value="custom">Custom</option>
            </select>

            <select
              className="select"
              value={search.type}
              onChange={(event) => update({ type: event.target.value as AccountSearch['type'] })}
              aria-label="Transaction type"
            >
              <option value="all">All types</option>
              <option value="credit">Credits</option>
              <option value="debit">Debits</option>
            </select>

            <select
              className="select"
              value={search.status}
              onChange={(event) => update({ status: event.target.value as AccountSearch['status'] })}
              aria-label="Status"
            >
              <option value="all">Any status</option>
              <option value="posted">Posted</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="reversed">Reversed</option>
            </select>

            <select
              className="select"
              value={search.category}
              onChange={(event) => update({ category: event.target.value })}
              aria-label="Category"
            >
              {CATEGORIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            iconLeft={<RotateCcw size={13} />}
            onClick={() =>
              void navigate({
                search: {
                  dateRange: '30d',
                  category: 'all',
                  type: 'all',
                  status: 'all',
                  q: '',
                  sort: 'newest',
                  page: 1,
                  perPage: 20,
                },
                replace: true,
              })
            }
          >
            Reset
          </Button>
        </div>

        {search.dateRange === 'custom' ? (
          <div className="filter-bar" style={{ background: 'var(--stone-soft)' }}>
            <label className="small muted">
              From{' '}
              <input
                type="date"
                className="input"
                style={{ width: 'auto', minHeight: 38, marginLeft: 6 }}
                value={search.from ?? ''}
                onChange={(event) => update({ dateRange: 'custom', from: event.target.value || undefined })}
              />
            </label>
            <label className="small muted">
              To{' '}
              <input
                type="date"
                className="input"
                style={{ width: 'auto', minHeight: 38, marginLeft: 6 }}
                value={search.to ?? ''}
                onChange={(event) => update({ dateRange: 'custom', to: event.target.value || undefined })}
              />
            </label>
            <label className="small muted">
              Order{' '}
              <select
                className="select"
                value={search.sort}
                onChange={(event) => update({ sort: event.target.value as AccountSearch['sort'] })}
                aria-label="Sort order"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
          </div>
        ) : null}

        {summary ? (
          <div className="summary-strip">
            <div className="summary-strip__item">
              <span className="summary-strip__label">Credits in range</span>
              <span className="summary-strip__value text-green">+{formatNaira(summary.creditsMinor)}</span>
            </div>
            <div className="summary-strip__item">
              <span className="summary-strip__label">Debits in range</span>
              <span className="summary-strip__value">−{formatNaira(summary.debitsMinor)}</span>
            </div>
            <div className="summary-strip__item">
              <span className="summary-strip__label">Matching transactions</span>
              <span className="summary-strip__value">{summary.count}</span>
            </div>
            <div className="summary-strip__item">
              <span className="summary-strip__label">Balance snapshot</span>
              <span className="summary-strip__value">
                {transactions.data ? formatNaira(transactions.data.balance.available_balance_minor) : '—'}
              </span>
            </div>
          </div>
        ) : null}

        {transactions.isPending ? (
          <TransactionRowsSkeleton rows={8} />
        ) : transactions.isError ? (
          <ErrorState
            title="Transactions unavailable"
            message={transactions.error instanceof Error ? transactions.error.message : 'Try again.'}
            onRetry={() => void transactions.refetch()}
          />
        ) : (
          <>
            <TransactionList
              transactions={transactions.data?.data ?? []}
              emptyTitle="Nothing in this view"
              emptyDescription="No transactions match these filters. Try widening the date range or resetting."
            />
            <div className="pagination">
              <span>
                Page {transactions.data?.meta.page ?? 1} of {transactions.data?.meta.lastPage ?? 1} ·{' '}
                {transactions.data?.meta.total ?? 0} transactions
              </span>
              <div className="pagination__buttons">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={(transactions.data?.meta.page ?? 1) <= 1}
                  onClick={() => update({ page: ((transactions.data?.meta.page ?? 1) - 1) })}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!(transactions.data?.meta.hasMore ?? false)}
                  onClick={() => update({ page: ((transactions.data?.meta.page ?? 1) + 1) })}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
