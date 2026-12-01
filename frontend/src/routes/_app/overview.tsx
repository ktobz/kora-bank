import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  FileText,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { useAccountsQuery, useRecentTransactionsQuery } from '../../features/accounts/hooks'
import { useProfileQuery } from '../../features/auth/hooks'
import { fetchTransfers } from '../../features/transfers/api'
import { fetchUnreadCount } from '../../features/notifications/api'
import { queryKeys } from '../../lib/queryKeys'
import { STALE } from '../../lib/queryClient'
import { useAuth } from '../../lib/auth'
import { greetingFor, formatDate, formatDateTime } from '../../lib/dates'
import { formatNaira } from '../../lib/money'
import { formatAccountNumber } from '../../lib/format'
import { DEFAULT_ACCOUNT_SEARCH } from '../../lib/filters'
import { AccountNumber } from '../../components/ui/AccountNumber'
import { OverviewSkeleton, TransactionRowsSkeleton } from '../../components/data/Skeletons'
import { TransactionList } from '../../components/data/TransactionList'
import { ErrorState, EmptyState } from '../../components/ui/States'
import { Badge } from '../../components/ui/Badge'
import type { Transfer } from '../../types'

export const Route = createFileRoute('/_app/overview')({
  component: OverviewPage,
})

function OverviewPage() {
  const { user } = useAuth()
  useProfileQuery()
  const accounts = useAccountsQuery()
  const recent = useRecentTransactionsQuery(8)
  const unread = useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: fetchUnreadCount,
    staleTime: STALE.balancesAndStatus,
  })
  const transfers = useQuery({
    queryKey: queryKeys.transfers('overview'),
    queryFn: () => fetchTransfers({ limit: 6 }),
    staleTime: STALE.balancesAndStatus,
  })

  const isLoading = accounts.isPending || recent.isPending
  const hasError = accounts.isError

  if (isLoading) return <OverviewSkeleton />

  if (hasError || !accounts.data) {
    return (
      <div className="content">
        <ErrorState
          message={
            accounts.error instanceof Error
              ? accounts.error.message
              : 'We could not load your accounts. Your balance is safe.'
          }
          onRetry={() => {
            void accounts.refetch()
            void recent.refetch()
            void transfers.refetch()
          }}
        />
      </div>
    )
  }

  const allAccounts = accounts.data.accounts
  const primary = allAccounts.find((account) => account.isPrimary) ?? allAccounts[0]
  const totals = accounts.data.totals
  const scheduled = (transfers.data?.transfers ?? []).filter(
    (transfer: Transfer) => transfer.scheduleType === 'scheduled' && transfer.status === 'confirmed',
  )
  const firstName = user?.name.split(' ')[0] ?? 'there'

  return (
    <div className="content">
      <div className="page-head">
        <div className="greeting">
          <span className="greeting__date">{formatDate(new Date())} · West Africa Time</span>
          <h1 className="page-title">
            {greetingFor()}, {firstName}.
          </h1>
          <p className="page-head__desc">
            Here is where your money stands today — balances, recent movement and what is waiting.
          </p>
        </div>
        <div className="page-head__actions">
          <Link to="/statements" className="btn btn--secondary btn--sm">
            <FileText size={15} />
            Statements
          </Link>
          <Link to="/transfers" className="btn btn--primary btn--sm">
            <Send size={15} />
            Send money
          </Link>
        </div>
      </div>

      <div className="grid-main">
        <div className="stack-lg">
          <section className="balance-hero" aria-label="Total available balance">
            <div className="balance-hero__brass-line" aria-hidden />
            <div className="balance-hero__top">
              <div>
                <div className="balance-hero__label">Total available across Kora</div>
                <div className="balance-hero__account">
                  {primary ? `${primary.name.toUpperCase()} · ${formatAccountNumber(primary.number)}` : 'NO ACCOUNT'}
                </div>
              </div>
              <Badge tone="success" dot>
                {allAccounts.length} account{allAccounts.length === 1 ? '' : 's'} live
              </Badge>
            </div>

            <div className="balance-hero__amount">
              <div className="display-balance">{formatNaira(totals.availableBalanceMinor)}</div>
              <span style={{ fontSize: 12, color: 'rgba(245,239,226,0.55)' }}>
                Ledger balance {formatNaira(totals.ledgerBalanceMinor)} · pending holds{' '}
                {formatNaira(totals.pendingHoldsMinor)}
              </span>
            </div>

            <div className="balance-hero__meta">
              <div className="balance-hero__meta-item">
                <span className="balance-hero__meta-label">Available now</span>
                <span className="balance-hero__meta-value">{formatNaira(totals.availableBalanceMinor)}</span>
              </div>
              <div className="balance-hero__meta-item">
                <span className="balance-hero__meta-label">Pending holds</span>
                <span className="balance-hero__meta-value">{formatNaira(totals.pendingHoldsMinor)}</span>
              </div>
              <div className="balance-hero__meta-item">
                <span className="balance-hero__meta-label">Unread alerts</span>
                <span className="balance-hero__meta-value">{unread.data?.unreadCount ?? 0}</span>
              </div>
              <div className="balance-hero__meta-item">
                <span className="balance-hero__meta-label">Currency</span>
                <span className="balance-hero__meta-value">NGN · Naira</span>
              </div>
            </div>

            <div className="balance-hero__actions">
              <Link to="/transfers" className="btn btn--primary">
                <Send size={16} />
                Send money
              </Link>
              {primary ? (
                <Link
                  to="/accounts/$accountId"
                  params={{ accountId: primary.id }}
                  search={DEFAULT_ACCOUNT_SEARCH}
                  className="btn btn--secondary"
                >
                  <Wallet size={16} />
                  View account
                </Link>
              ) : null}
            </div>
          </section>

          <section>
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h2 className="section-title">Your accounts</h2>
              <Link to="/statements" className="btn btn--link">
                Download statements
              </Link>
            </div>
            {allAccounts.length === 0 ? (
              <div className="surface">
                <EmptyState
                  title="No accounts yet"
                  description="Finish onboarding to open your Kora Everyday and Reserve accounts."
                  icon={<Wallet size={20} />}
                  action={
                    <Link to="/onboarding" className="btn btn--primary btn--sm">
                      Continue onboarding
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="grid-2">
                {allAccounts.map((account) => (
                  <Link
                    key={account.id}
                    to="/accounts/$accountId"
                    params={{ accountId: account.id }}
                    search={DEFAULT_ACCOUNT_SEARCH}
                    className="account-card"
                  >
                    <div className="account-card__top">
                      <div>
                        <div className="account-card__type">
                          {account.type === 'savings' ? 'Savings · 8.5% p.a.' : 'Current account'}
                        </div>
                        <div className="account-card__name">{account.name}</div>
                        <AccountNumber number={account.number} className="account-card__number" />
                      </div>
                      <Badge tone={account.status === 'active' ? 'success' : 'danger'} dot>
                        {account.status}
                      </Badge>
                    </div>
                    <div>
                      <div className="account-card__balance">{formatNaira(account.availableBalanceMinor)}</div>
                      <div className="small muted">available to spend</div>
                    </div>
                    <div className="account-card__footer">
                      <span>
                        Ledger {formatNaira(account.ledgerBalanceMinor)}
                        {account.pendingHoldsMinor > 0 ? ` · holds ${formatNaira(account.pendingHoldsMinor)}` : ''}
                      </span>
                      <ArrowUpRight size={15} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2 className="section-title">Recent activity</h2>
                <p className="hint" style={{ marginTop: 3 }}>
                  Latest credits, debits and holds across accounts.
                </p>
              </div>
              {primary ? (
                <Link
                  to="/accounts/$accountId"
                  params={{ accountId: primary.id }}
                  search={DEFAULT_ACCOUNT_SEARCH}
                  className="btn btn--ghost btn--sm"
                >
                  View all <ArrowRight size={14} />
                </Link>
              ) : null}
            </div>
            {recent.isPending ? (
              <TransactionRowsSkeleton rows={6} />
            ) : recent.isError ? (
              <ErrorState
                title="Activity unavailable"
                message="We could not load recent transactions."
                onRetry={() => void recent.refetch()}
              />
            ) : (
              <TransactionList
                transactions={recent.data?.data ?? []}
                emptyTitle="No activity yet"
                emptyDescription="Your first credit or debit will show up here, with status in WAT."
              />
            )}
          </section>
        </div>

        <aside className="stack">
          <section className="surface surface--pad stack">
            <div className="row-between">
              <h2 className="section-title">Move quickly</h2>
              <Sparkles size={16} style={{ color: 'var(--brass)' }} />
            </div>
            <div className="quick-actions">
              <Link to="/transfers" className="quick-action">
                <Send size={18} />
                Send
              </Link>
              <Link to="/statements" className="quick-action">
                <FileText size={18} />
                Statement
              </Link>
              <Link to="/cards" className="quick-action">
                <Snowflake size={18} />
                Freeze card
              </Link>
              <Link to="/insights" search={{ range: 30 }} className="quick-action">
                <ArrowDownLeft size={18} />
                Insights
              </Link>
            </div>
            <div className="note-box">
              <ShieldCheck size={15} />
              <span>
                Transfers are revalidated immediately before submission. If a balance or fee moves, you
                will be asked to accept the change.
              </span>
            </div>
          </section>

          <section className="surface surface--pad stack">
            <div className="row-between">
              <h2 className="section-title">Scheduled & pending</h2>
              <Badge tone={scheduled.length ? 'warning' : 'neutral'}>{scheduled.length} scheduled</Badge>
            </div>
            {transfers.isPending ? (
              <div className="skeleton-stack" aria-busy="true">
                <span className="skeleton skeleton--text" style={{ width: '62%' }} />
                <span className="skeleton" style={{ height: 50, width: '100%' }} />
                <span className="skeleton skeleton--text" style={{ width: '40%' }} />
              </div>
            ) : scheduled.length === 0 ? (
              <div className="stack-sm">
                <p className="small muted">No scheduled transfers. Send now, or schedule for later.</p>
                <Link to="/transfers" className="btn btn--secondary btn--sm">
                  Schedule a transfer
                </Link>
              </div>
            ) : (
              <div className="stack-sm">
                {scheduled.map((transfer) => (
                  <Link
                    key={transfer.id}
                    to="/transfers/$transferId"
                    params={{ transferId: transfer.id }}
                    className="beneficiary-option"
                  >
                    <span className="avatar avatar--stone" style={{ width: 34, height: 34, fontSize: 11 }}>
                      {transfer.beneficiary.name
                        .split(' ')
                        .map((part) => part.charAt(0))
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <span style={{ flex: 1 }}>
                      <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600 }}>
                        {transfer.beneficiary.name}
                      </span>
                      <span className="tiny muted">
                        {transfer.scheduledFor ? formatDateTime(transfer.scheduledFor) : 'Scheduled'}
                      </span>
                    </span>
                    <span className="tnum" style={{ fontSize: 12, fontWeight: 600 }}>
                      {formatNaira(transfer.amountMinor)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="surface surface--pad stack">
            <div className="row-between">
              <h2 className="section-title">Security posture</h2>
              <Badge tone={user?.twoFactorEnabled ? 'success' : 'warning'} dot>
                {user?.twoFactorEnabled ? '2FA on' : '2FA off'}
              </Badge>
            </div>
            <div className="stack-sm">
              <div className="row-between small">
                <span className="muted">Last sign in</span>
                <span className="tnum" style={{ fontSize: 11 }}>
                  {user?.lastLoginAt ? formatDateTime(user.lastLoginAt) : '—'}
                </span>
              </div>
              <div className="row-between small">
                <span className="muted">KYC tier</span>
                <span>Tier {user?.kycTier ?? 0}</span>
              </div>
              <div className="row-between small">
                <span className="muted">Audit chain</span>
                <span className="text-green" style={{ fontWeight: 600 }}>Append-only</span>
              </div>
            </div>
            <Link to="/settings" search={{ tab: 'security' }} className="btn btn--secondary btn--sm">
              <ShieldCheck size={14} />
              Review security
            </Link>
          </section>

          <section className="surface surface--pad stack" style={{ background: 'var(--stone-soft)' }}>
            <div className="row" style={{ gap: 10 }}>
              <CreditCard size={18} style={{ color: 'var(--brass-deep)' }} />
              <h2 className="section-title">Card controls</h2>
            </div>
            <p className="small muted">
              Freeze instantly, block online payments, or set a travel notice. Velocity auto-freeze
              protects abnormal spend.
            </p>
            <Link to="/cards" className="btn btn--ghost btn--sm">
              Manage cards <ArrowRight size={14} />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
