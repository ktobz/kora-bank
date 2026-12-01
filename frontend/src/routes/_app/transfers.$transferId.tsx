import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  Repeat2,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { fetchTransfer } from '../../features/transfers/api'
import { queryKeys } from '../../lib/queryKeys'
import { formatNaira } from '../../lib/money'
import { formatDateTime } from '../../lib/dates'
import { humanize } from '../../lib/format'
import { TransferDetailSkeleton } from '../../components/data/Skeletons'
import { ErrorState } from '../../components/ui/States'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { CopyField } from '../../components/ui/CopyField'

export const Route = createFileRoute('/_app/transfers/$transferId')({
  component: TransferDetailPage,
})

const STATE_LABELS: Record<string, string> = {
  draft: 'Draft created',
  reviewing: 'Reviewed',
  revalidating: 'Revalidated against ledger',
  awaiting_acceptance: 'Change acceptance recorded',
  submitting: 'Submitted with idempotency key',
  confirmed: 'Transfer confirmed',
  failed: 'Transfer failed',
}

function TransferDetailPage() {
  const { transferId } = Route.useParams()
  const transfer = useQuery({
    queryKey: queryKeys.transfer(transferId),
    queryFn: () => fetchTransfer(transferId),
    staleTime: 10_000,
  })

  if (transfer.isPending) return <TransferDetailSkeleton />

  if (transfer.isError || !transfer.data) {
    return (
      <div className="content">
        <ErrorState
          title="Transfer unavailable"
          message={
            transfer.error instanceof Error ? transfer.error.message : 'We could not load this transfer.'
          }
          onRetry={() => void transfer.refetch()}
        />
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Link to="/transfers" className="btn btn--secondary btn--sm">
            <ArrowLeft size={14} /> Back to transfers
          </Link>
        </div>
      </div>
    )
  }

  const data = transfer.data.transfer
  const confirmed = data.status === 'confirmed'
  const events =
    data.events && data.events.length > 0
      ? data.events
      : [
          {
            state: 'confirmed',
            meta: null,
            createdAt: data.confirmedAt ?? data.createdAt,
          },
        ]

  return (
    <div className="content">
      <div className="page-head">
        <div className="page-head__text">
          <Link to="/transfers" className="auth-back">
            <ArrowLeft size={14} />
            All transfers
          </Link>
          <span className="eyebrow">Transfer receipt</span>
          <h1 className="page-title">
            {confirmed ? 'Money moved.' : 'Transfer in progress.'}
          </h1>
          <div className="row-wrap">
            <StatusBadge status={data.status} />
            {data.scheduleType === 'scheduled' ? (
              <Badge tone="warning" dot>
                Scheduled
              </Badge>
            ) : null}
            <Badge tone="success" dot>
              Idempotency protected
            </Badge>
          </div>
        </div>
        <div className="page-head__actions">
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Printer size={14} />}
            onClick={() => window.print()}
          >
            Print
          </Button>
          <Link
            to="/transfers"
            search={{
              beneficiaryId: data.beneficiary.id ?? undefined,
              sourceAccountId: data.sourceAccountId,
            }}
            className="btn btn--primary btn--sm"
          >
            <Repeat2 size={14} />
            Send again
          </Link>
        </div>
      </div>

      <div className="grid-aside">
        <section className="surface surface--pad stack-lg">
          <div className="success-hero" style={{ paddingTop: 6 }}>
            <span
              className="success-hero__icon"
              style={
                confirmed
                  ? undefined
                  : { background: 'var(--amber-soft)', color: 'var(--amber)', borderColor: 'rgba(168,106,23,0.25)' }
              }
            >
              {confirmed ? <CheckCircle2 size={28} /> : <Clock size={28} />}
            </span>
            <div className="eyebrow">Amount sent</div>
            <div className="display-balance">{formatNaira(data.amountMinor)}</div>
            <p className="small muted">
              {data.beneficiary.name} · {data.beneficiary.bankName}
            </p>
            <span className="mono small muted">{data.beneficiary.accountNumber}</span>
          </div>

          <div className="receipt">
            <div className="stack-sm">
              <div className="row-between small">
                <span className="muted">Reference</span>
                <span className="mono">{data.reference}</span>
              </div>
              <div className="row-between small">
                <span className="muted">Fee</span>
                <span className="tnum" style={{ fontWeight: 600 }}>{formatNaira(data.feeMinor)}</span>
              </div>
              <div className="row-between small">
                <span className="muted">Total debit</span>
                <span className="tnum" style={{ fontWeight: 600 }}>{formatNaira(data.totalDebitMinor)}</span>
              </div>
              <div className="row-between small">
                <span className="muted">Memo</span>
                <span>{data.memo || '—'}</span>
              </div>
              <div className="row-between small">
                <span className="muted">Arrival</span>
                <span>{data.estimatedArrivalAt ? formatDateTime(data.estimatedArrivalAt) : '—'}</span>
              </div>
              <div className="row-between small">
                <span className="muted">Submitted</span>
                <span className="tnum">
                  {data.submittedAt ? formatDateTime(data.submittedAt) : formatDateTime(data.createdAt)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="section-title" style={{ marginBottom: 14 }}>
              Transfer timeline
            </h3>
            <div className="timeline">
              {events.map((event, index) => (
                <div
                  key={`${event.state}-${index}`}
                  className="timeline__item"
                  data-complete={index < events.length - 1 || confirmed}
                >
                  <div className="timeline__rail">
                    <span className="timeline__dot" />
                    <span className="timeline__line" />
                  </div>
                  <div className="timeline__content">
                    <span className="timeline__title">
                      {STATE_LABELS[event.state] ?? humanize(event.state)}
                    </span>
                    <span className="timeline__time">{formatDateTime(event.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="note-box">
            <ShieldCheck size={15} />
            <span>
              This transfer was submitted with an idempotency key and revalidation hash. Retrying the
              submission returns this same result instead of debiting again.
            </span>
          </div>
        </section>

        <aside className="stack">
          <section className="surface surface--pad stack">
            <h3 className="section-title">Ledger effect</h3>
            <div className="review-block">
              <div className="review-line">
                <span className="review-line__label">Available before</span>
                <span className="review-line__value mono">
                  {data.availableBalanceMinor !== null ? formatNaira(data.availableBalanceMinor) : '—'}
                </span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Available after</span>
                <span className="review-line__value mono">
                  {data.resultingBalanceMinor !== null ? formatNaira(data.resultingBalanceMinor) : '—'}
                </span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Schedule</span>
                <span className="review-line__value">
                  {data.scheduleType === 'scheduled' && data.scheduledFor
                    ? formatDateTime(data.scheduledFor)
                    : 'Immediate'}
                </span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Confirmed</span>
                <span className="review-line__value mono">
                  {data.confirmedAt ? formatDateTime(data.confirmedAt) : '—'}
                </span>
              </div>
            </div>
          </section>

          <section className="surface surface--pad stack">
            <div className="row-between">
              <span className="eyebrow">Reference</span>
              <Send size={14} style={{ color: 'var(--slate)' }} />
            </div>
            <CopyField value={data.reference} label="Copy transfer reference" />
            <p className="tiny muted">
              Keep this reference for support. Times are stored in UTC and shown in West Africa Time.
            </p>
          </section>

          <Link to="/transfers" className="btn btn--secondary btn--block">
            <Download size={15} />
            Back to transfer desk
          </Link>
        </aside>
      </div>
    </div>
  )
}
