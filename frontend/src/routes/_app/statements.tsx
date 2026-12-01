import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  Download,
  FileDown,
  FileText,
  History,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import { useAccountsQuery } from '../../features/accounts/hooks'
import {
  exportStatement,
  fetchStatementDownloadUrl,
  fetchStatements,
  requestStatement,
} from '../../features/statements/api'
import { validateStatementsSearch } from '../../lib/filters'
import { queryKeys } from '../../lib/queryKeys'
import { formatNaira } from '../../lib/money'
import { formatDate, formatDateTime, formatMonth } from '../../lib/dates'
import { formatBytes } from '../../lib/format'
import type { Statement } from '../../types'
import { StatementsSkeleton } from '../../components/data/Skeletons'
import { EmptyState, ErrorState } from '../../components/ui/States'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Field, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { CopyField } from '../../components/ui/CopyField'
import { useToast } from '../../components/ui/Toast'

export const Route = createFileRoute('/_app/statements')({
  validateSearch: validateStatementsSearch,
  component: StatementsPage,
})

function previousMonth(): string {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() - 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function StatementsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const accounts = useAccountsQuery()
  const client = useQueryClient()
  const toast = useToast()

  const [accountId, setAccountId] = useState(search.accountId ?? '')
  const [period, setPeriod] = useState(search.period ?? previousMonth())
  const [hashStatement, setHashStatement] = useState<Statement | null>(null)

  useEffect(() => {
    if (!accountId && accounts.data?.accounts.length) {
      const primary = accounts.data.accounts.find((account) => account.isPrimary) ?? accounts.data.accounts[0]
      setAccountId(primary.id)
      void navigate({ search: (prev) => ({ ...prev, accountId: primary.id }), replace: true })
    }
  }, [accountId, accounts.data, navigate])

  const statements = useQuery({
    queryKey: queryKeys.statements,
    queryFn: fetchStatements,
    staleTime: 10_000,
    refetchInterval: (query) => {
      const rows = query.state.data?.statements ?? []
      return rows.some((row) => row.status === 'queued' || row.status === 'generating') ? 4_000 : false
    },
  })

  const generate = useMutation({
    mutationFn: requestStatement,
    onSuccess: (response) => {
      void client.invalidateQueries({ queryKey: queryKeys.statements })
      toast.success(
        'Statement requested',
        response.statement.status === 'ready'
          ? `${formatMonth(response.statement.period)} is ready to download.`
          : 'We are generating your PDF. It will appear here shortly.',
      )
    },
    onError: (error) =>
      toast.error('Statement failed', error instanceof Error ? error.message : 'Try another period.'),
  })

  const download = useMutation({
    mutationFn: fetchStatementDownloadUrl,
    onSuccess: (response) => {
      window.open(response.url, '_blank', 'noopener,noreferrer')
      toast.info('Signed link issued', 'The download link expires in 10 minutes.')
    },
    onError: (error) =>
      toast.error('Download unavailable', error instanceof Error ? error.message : 'Try again.'),
  })

  const exportFile = useMutation({
    mutationFn: (payload: { statement: Statement; format: 'csv' | 'ofx' }) =>
      exportStatement(payload.statement.id, payload.statement.period, payload.format),
    onSuccess: () => toast.success('Export ready', 'Your file has been downloaded.'),
    onError: (error) =>
      toast.error('Export failed', error instanceof Error ? error.message : 'Try again.'),
  })

  if (accounts.isPending || statements.isPending) return <StatementsSkeleton />

  if (accounts.isError || statements.isError) {
    return (
      <div className="content">
        <ErrorState
          title="Statements unavailable"
          message="We could not load your statements. Your files remain safe in private storage."
          onRetry={() => {
            void accounts.refetch()
            void statements.refetch()
          }}
        />
      </div>
    )
  }

  const accountsList = accounts.data?.accounts ?? []
  const rows = (statements.data?.statements ?? []).filter((statement) =>
    search.accountId ? statement.accountId === search.accountId : true,
  )
  const activeAccount = accountsList.find((account) => account.id === accountId) ?? accountsList[0]

  return (
    <div className="content">
      <PageHeader
        eyebrow="Statements & records"
        title="Evidence, on demand."
        description="Monthly PDF statements are deterministic and hashed with SHA-256. Download links are signed and short-lived."
        actions={
          <Badge tone="success" dot>
            Private storage
          </Badge>
        }
      />

      <section className="surface surface--pad stack">
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="section-title">Request a statement</h2>
            <p className="hint" style={{ marginTop: 3 }}>
              Statements are available for completed months only.
            </p>
          </div>
          <Badge tone="neutral">{activeAccount?.name ?? 'Kora account'}</Badge>
        </div>

        <div className="form-grid form-grid--three" style={{ alignItems: 'end' }}>
          <Field label="Account" htmlFor="statement-account">
            <Select
              id="statement-account"
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value)
                void navigate({
                  search: (prev) => ({ ...prev, accountId: event.target.value }),
                  replace: true,
                })
              }}
            >
              {accountsList.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {account.number}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Month" htmlFor="statement-period">
            <input
              id="statement-period"
              type="month"
              className="input"
              value={period}
              max={previousMonth()}
              onChange={(event) => setPeriod(event.target.value)}
            />
          </Field>
          <Button
            size="md"
            loading={generate.isPending}
            iconLeft={<FileDown size={15} />}
            disabled={!activeAccount || !period}
            onClick={() => {
              if (!activeAccount) return
              generate.mutate({ accountId: activeAccount.id, period })
            }}
          >
            Generate PDF
          </Button>
        </div>

        <div className="note-box">
          <ShieldCheck size={15} />
          <span>
            Each PDF embeds the statement ID, period, opening/closing balances and full transaction
            table. The download endpoint re-hashes the file before serving it.
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="section-title">Statement library</h2>
            <p className="hint">Newest periods first · all files in private object storage.</p>
          </div>
          <Badge tone="neutral">{rows.length} files</Badge>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No statements yet"
            description="Generate your first monthly statement above. It will be hashed and stored privately."
            icon={<FileText size={20} />}
          />
        ) : (
          rows.map((statement) => (
            <div key={statement.id} className="statement-row">
              <span className="icon-circle">
                <History size={17} />
              </span>
              <div className="statement-row__period">
                <span className="statement-row__title">{formatMonth(statement.period)}</span>
                <span className="tiny muted">{statement.accountName}</span>
              </div>
              <div className="statement-row__meta">
                <span>
                  Closing{' '}
                  <span className="tnum" style={{ fontWeight: 600 }}>
                    {formatNaira(statement.closingBalanceMinor)}
                  </span>
                </span>
                <span>{statement.transactionCount} transactions</span>
                <span>{formatBytes(statement.sizeBytes)}</span>
                {statement.generatedAt ? <span>Generated {formatDate(statement.generatedAt)}</span> : null}
              </div>
              <div className="row" style={{ gap: 8 }}>
                <StatusBadge status={statement.status} />
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setHashStatement(statement)}
                  aria-label={`View integrity hash for ${statement.period}`}
                >
                  <Lock size={13} />
                  Hash
                </button>
              </div>
              <div className="statement-row__actions">
                <Button
                  variant="secondary"
                  size="sm"
                  iconLeft={<Download size={13} />}
                  loading={download.isPending && download.variables === statement.id}
                  disabled={statement.status !== 'ready'}
                  onClick={() => download.mutate(statement.id)}
                >
                  PDF
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={statement.status !== 'ready'}
                  loading={exportFile.isPending}
                  onClick={() => exportFile.mutate({ statement, format: 'csv' })}
                >
                  CSV
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={statement.status !== 'ready'}
                  onClick={() => exportFile.mutate({ statement, format: 'ofx' })}
                >
                  OFX
                </Button>
              </div>
              {statement.status === 'failed' ? (
                <span className="tiny text-red" style={{ flexBasis: '100%' }}>
                  {statement.failureReason ?? 'Generation failed. Request the month again.'}
                </span>
              ) : null}
            </div>
          ))
        )}
      </section>

      <Modal
        open={Boolean(hashStatement)}
        onClose={() => setHashStatement(null)}
        title="Integrity hash"
        description="A SHA-256 digest of the generated PDF bytes. The download endpoint verifies this before serving."
      >
        {hashStatement ? (
          <div className="stack">
            <div className="row-between small">
              <span className="muted">Period</span>
              <span className="mono">{hashStatement.period}</span>
            </div>
            <div className="row-between small">
              <span className="muted">Generated</span>
              <span className="mono">
                {hashStatement.generatedAt ? formatDateTime(hashStatement.generatedAt) : '—'}
              </span>
            </div>
            <CopyField value={hashStatement.sha256 ?? 'not ready'} label="Copy SHA-256" />
            <div className="note-box">
              <BadgeCheck size={15} />
              <span>Deterministic PDF generation means re-running the same statement yields the same hash.</span>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
