import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Clock,
  Info,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react'
import { useAccountsQuery } from '../../features/accounts/hooks'
import { fetchBeneficiaries, fetchBanks, createBeneficiary } from '../../features/beneficiaries/api'
import {
  fetchTransfers,
  revalidateTransfer,
  submitTransfer,
} from '../../features/transfers/api'
import type { RevalidatePayload } from '../../features/transfers/api'
import { validateTransfersSearch } from '../../lib/filters'
import {
  clearTransferDraft,
  createTransferDraft,
  loadTransferDraft,
  saveTransferDraft,
} from '../../lib/idempotency'
import type { TransferDraft } from '../../lib/idempotency'
import { formatNaira, estimatedFeeMinor, parseNairaToMinor } from '../../lib/money'
import { formatDateTime, watInputToUtcIso } from '../../lib/dates'
import { humanize } from '../../lib/format'
import { queryKeys } from '../../lib/queryKeys'

import type { Beneficiary, TransferQuote } from '../../types'
import { ApiError } from '../../lib/api'
import { TransferSkeleton } from '../../components/data/Skeletons'
import { ErrorState, EmptyState } from '../../components/ui/States'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Field, Select, TextInput, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { CopyField } from '../../components/ui/CopyField'
import { useToast } from '../../components/ui/Toast'
import { PageHeader } from '../../components/ui/PageHeader'

export const Route = createFileRoute('/_app/transfers/')({
  validateSearch: validateTransfersSearch,
  component: TransferPage,
})

type Step = 'draft' | 'reviewing' | 'revalidating' | 'awaiting_acceptance' | 'submitting' | 'confirmed'

interface ReviewBaseline {
  availableBalanceMinor: number
  feeMinor: number
  totalDebitMinor: number
  coolingOffActive: boolean
}

interface DiffRow {
  label: string
  oldValue: string
  newValue: string
}

const BLOCKER_COPY: Record<string, string> = {
  insufficient_funds: 'Your available balance (after pending holds) is too low.',
  daily_limit_exceeded: 'This transfer exceeds your daily transfer limit.',
  monthly_limit_exceeded: 'This transfer exceeds your monthly transfer limit.',
  beneficiary_cooling_off: 'This beneficiary is still within the 24-hour cooling-off window.',
  account_restricted: 'This account is not currently able to send money.',
  below_minimum: 'The amount is below the minimum transfer amount.',
  above_maximum: 'The amount is above the maximum single transfer amount.',
}

function TransferPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const client = useQueryClient()
  const toast = useToast()

  const accounts = useAccountsQuery()
  const beneficiaries = useQuery({
    queryKey: queryKeys.beneficiaries,
    queryFn: fetchBeneficiaries,
    staleTime: 60_000,
  })
  const recentTransfers = useQuery({
    queryKey: queryKeys.transfers('recent'),
    queryFn: () => fetchTransfers({ limit: 6 }),
    staleTime: 10_000,
  })

  const [draft, setDraft] = useState<TransferDraft>(() => {
    const existing = loadTransferDraft()
    const base = existing ?? createTransferDraft()
    if (search.sourceAccountId) base.sourceAccountId = search.sourceAccountId
    if (search.beneficiaryId) base.beneficiaryId = search.beneficiaryId
    return base
  })
  const [restored] = useState(() => {
    const existing = loadTransferDraft()
    return Boolean(existing && (existing.amountMinor > 0 || existing.beneficiaryId))
  })
  const cleared = useRef(false)

  const [amountInput, setAmountInput] = useState(() =>
    draft.amountMinor > 0 ? String(draft.amountMinor / 100) : '',
  )
  const [step, setStep] = useState<Step>('draft')
  const [baseline, setBaseline] = useState<ReviewBaseline | null>(null)
  const [quote, setQuote] = useState<TransferQuote | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [beneficiaryModalOpen, setBeneficiaryModalOpen] = useState(false)

  useEffect(() => {
    if (!cleared.current) saveTransferDraft(draft)
  }, [draft])

  useEffect(() => {
    if (!draft.sourceAccountId && accounts.data?.accounts.length) {
      const primary = accounts.data.accounts.find((account) => account.isPrimary) ?? accounts.data.accounts[0]
      setDraft((current) => ({ ...current, sourceAccountId: primary.id }))
    }
  }, [accounts.data, draft.sourceAccountId])

  const selectedAccount = accounts.data?.accounts.find((account) => account.id === draft.sourceAccountId)
  const selectedBeneficiary = beneficiaries.data?.beneficiaries.find(
    (beneficiary) => beneficiary.id === draft.beneficiaryId,
  )

  const feePreview = draft.amountMinor > 0 ? estimatedFeeMinor(draft.amountMinor) : 0
  const totalPreview = draft.amountMinor + feePreview

  const setField = <K extends keyof TransferDraft>(key: K, value: TransferDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value, status: current.status === 'draft' ? 'draft' : current.status }))
  }

  const buildBaseline = (): ReviewBaseline | null => {
    if (!selectedAccount) return null
    return {
      availableBalanceMinor: selectedAccount.availableBalanceMinor,
      feeMinor: feePreview,
      totalDebitMinor: totalPreview,
      coolingOffActive: Boolean(selectedBeneficiary?.coolingOffActive),
    }
  }

  const diffs: DiffRow[] = useMemo(() => {
    if (!quote || !baseline) return []
    const rows: DiffRow[] = []

    if (quote.availableBalanceMinor !== baseline.availableBalanceMinor) {
      rows.push({
        label: 'Available balance',
        oldValue: formatNaira(baseline.availableBalanceMinor),
        newValue: formatNaira(quote.availableBalanceMinor),
      })
    }

    if (quote.feeMinor !== baseline.feeMinor) {
      rows.push({
        label: 'Transfer fee',
        oldValue: formatNaira(baseline.feeMinor),
        newValue: formatNaira(quote.feeMinor),
      })
    }

    if (quote.totalDebitMinor !== baseline.totalDebitMinor) {
      rows.push({
        label: 'Total debit',
        oldValue: formatNaira(baseline.totalDebitMinor),
        newValue: formatNaira(quote.totalDebitMinor),
      })
    }

    if (quote.coolingOffActive !== baseline.coolingOffActive) {
      rows.push({
        label: 'Availability',
        oldValue: baseline.coolingOffActive ? 'Cooling off' : 'Available',
        newValue: quote.coolingOffActive
          ? `Cooling off until ${quote.coolingOffUntil ? formatDateTime(quote.coolingOffUntil) : 'later'}`
          : 'Available',
      })
    }

    if (quote.blockers.some((blocker) => blocker.includes('limit'))) {
      rows.push({
        label: 'Transfer limit',
        oldValue: 'Within limit',
        newValue: `Daily remaining ${formatNaira(quote.dailyRemainingMinor)}`,
      })
    }

    return rows
  }, [quote, baseline])

  const revalidate = useMutation({
    mutationFn: (payload: RevalidatePayload) => revalidateTransfer(payload),
    onMutate: () => {
      setStep('revalidating')
      setSubmitError(null)
      setValidationError(null)
    },
    onSuccess: (response) => {
      const newQuote = response.quote
      setQuote(newQuote)
      setAccepted(false)

      const nextDiffs = (() => {
        if (!baseline) return []
        const rows: string[] = []
        if (newQuote.availableBalanceMinor !== baseline.availableBalanceMinor) rows.push('available')
        if (newQuote.feeMinor !== baseline.feeMinor) rows.push('fee')
        if (newQuote.totalDebitMinor !== baseline.totalDebitMinor) rows.push('total')
        if (newQuote.coolingOffActive !== baseline.coolingOffActive) rows.push('cooling')
        if (newQuote.blockers.some((blocker) => blocker.includes('limit'))) rows.push('limit')
        return rows
      })()

      setStep(newQuote.canTransfer && nextDiffs.length === 0 ? 'reviewing' : 'awaiting_acceptance')
    },
    onError: (error) => {
      setStep('draft')
      setSubmitError(error instanceof Error ? error.message : 'We could not revalidate this transfer.')
    },
  })

  const submit = useMutation({
    mutationFn: () => {
      if (!quote) throw new Error('Revalidate before submitting.')
      return submitTransfer({
        idempotencyKey: draft.idempotencyKey,
        sourceAccountId: draft.sourceAccountId,
        beneficiaryId: draft.beneficiaryId,
        amountMinor: draft.amountMinor,
        memo: draft.memo,
        scheduleType: draft.scheduleType,
        scheduledFor: draft.scheduleType === 'scheduled' ? draft.scheduledFor : null,
        revalidationHash: quote.revalidationHash,
        acceptedValues: quote
          ? {
              availableBalanceMinor: quote.availableBalanceMinor,
              feeMinor: quote.feeMinor,
              totalDebitMinor: quote.totalDebitMinor,
              resultingBalanceMinor: quote.resultingBalanceMinor,
              estimatedArrivalAt: quote.estimatedArrivalAt,
            }
          : null,
      })
    },
    onMutate: () => {
      setStep('submitting')
      setSubmitError(null)
    },
    onSuccess: (response) => {
      cleared.current = true
      clearTransferDraft()
      setStep('confirmed')

      void client.invalidateQueries({ queryKey: queryKeys.accounts })
      void client.invalidateQueries({ queryKey: ['accounts'] })
      void client.invalidateQueries({ queryKey: ['transactions'] })
      void client.invalidateQueries({ queryKey: ['transfers'] })
      void client.invalidateQueries({ queryKey: queryKeys.notifications })
      void client.invalidateQueries({ queryKey: queryKeys.unreadCount })

      toast.success('Transfer confirmed', `${formatNaira(response.transfer.amountMinor)} to ${response.transfer.beneficiary.name}.`)

      void navigate({
        to: '/transfers/$transferId',
        params: { transferId: response.transfer.id },
      })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'revalidation_required') {
        const newQuote = (error.details.quote ?? null) as TransferQuote | null
        if (newQuote) {
          setQuote(newQuote)
          setAccepted(false)
          setStep('awaiting_acceptance')
          toast.info('Conditions changed', 'Review the new values and accept them to continue.')
          return
        }
      }

      setStep('reviewing')
      setSubmitError(
        error instanceof ApiError
          ? `${error.message}${error.isNetworkError ? ' Retrying will reuse the same idempotency key.' : ''}`
          : 'The transfer could not be completed. Please try again.',
      )
    },
  })

  const startRevalidation = () => {
    if (!selectedAccount) {
      setValidationError('Choose an account to send from.')
      return
    }
    if (!selectedBeneficiary) {
      setValidationError('Choose or add a beneficiary.')
      return
    }

    const parsed = parseNairaToMinor(amountInput)
    if (parsed === null || parsed < 10_000) {
      setValidationError('Enter an amount of at least ₦100.00.')
      return
    }
    if (parsed > 100_000_000) {
      setValidationError('Single transfers are capped at ₦1,000,000.00.')
      return
    }
    if (draft.scheduleType === 'scheduled' && !draft.scheduledFor) {
      setValidationError('Choose a date and time for this scheduled transfer.')
      return
    }

    setValidationError(null)
    setDraft((current) => ({ ...current, amountMinor: parsed, status: 'reviewing' }))
    const nextBaseline = buildBaseline()
    setBaseline(nextBaseline ? { ...nextBaseline, totalDebitMinor: parsed + estimatedFeeMinor(parsed), feeMinor: estimatedFeeMinor(parsed) } : null)

    revalidate.mutate({
      sourceAccountId: draft.sourceAccountId,
      beneficiaryId: draft.beneficiaryId,
      amountMinor: parsed,
      scheduleType: draft.scheduleType,
      scheduledFor: draft.scheduleType === 'scheduled' ? draft.scheduledFor : null,
    })
  }

  if (accounts.isPending || beneficiaries.isPending) return <TransferSkeleton />

  if (accounts.isError || beneficiaries.isError || !accounts.data) {
    return (
      <div className="content">
        <ErrorState
          title="Transfer desk unavailable"
          message="We could not load your accounts or beneficiaries."
          onRetry={() => {
            void accounts.refetch()
            void beneficiaries.refetch()
          }}
        />
      </div>
    )
  }

  if (accounts.data.accounts.length === 0) {
    return (
      <div className="content">
        <EmptyState
          title="You need an account first"
          description="Complete onboarding to open a Kora account, then come back to send money."
          action={
            <Link to="/onboarding" className="btn btn--primary btn--sm">
              Continue onboarding
            </Link>
          }
        />
      </div>
    )
  }

  const stepIndex = ['draft', 'reviewing', 'revalidating', 'awaiting_acceptance', 'submitting'].indexOf(step)
  const inReview = ['reviewing', 'revalidating', 'awaiting_acceptance', 'submitting'].includes(step)
  const confirmBlocked = Boolean(quote && quote.blockers.length > 0)
  const needsAcceptance = !confirmBlocked && (diffs.length > 0 || step === 'awaiting_acceptance')
  const canConfirm =
    Boolean(quote) && !confirmBlocked && (!needsAcceptance || accepted) && step !== 'submitting'

  return (
    <div className="content">
      <PageHeader
        eyebrow="Money movement"
        title="Send money"
        description="One intent, one idempotency key. We revalidate right before we debit, and ask you to accept if anything moved."
        actions={
          <Link to="/overview" className="btn btn--secondary btn--sm">
            <ArrowLeft size={14} />
            Overview
          </Link>
        }
      />

      {restored ? (
        <div className="note-box">
          <RefreshCw size={15} />
          <span>
            We restored your draft and its idempotency key from this session. Submitting again will not
            create a second debit.
          </span>
        </div>
      ) : null}

      <div className="stepper" aria-label="Transfer progress">
        {[
          ['Details', 0],
          ['Review', 1],
          ['Revalidate', 2],
          ['Confirm', 3],
        ].map(([label, index], position) => (
          <div key={label as string} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div
              className="stepper__item"
              data-status={
                stepIndex > (index as number) || step === 'confirmed'
                  ? 'complete'
                  : stepIndex === (index as number)
                    ? 'active'
                    : undefined
              }
            >
              <span className="stepper__num">
                {stepIndex > (index as number) || step === 'confirmed' ? <Check size={11} /> : (index as number) + 1}
              </span>
              <span>{label as string}</span>
            </div>
            {position < 3 ? <ChevronRight size={14} className="stepper__chevron" /> : null}
          </div>
        ))}
      </div>

      <div className="transfer-layout">
        <section className="surface surface--pad stack-lg">
          {!inReview ? (
            <>
              <div className="row-between">
                <div>
                  <h2 className="display-md">Transfer details</h2>
                  <p className="hint" style={{ marginTop: 3 }}>
                    Amounts are stored in kobo. Fees preview here and are confirmed at revalidation.
                  </p>
                </div>
                <Badge tone="neutral">Draft</Badge>
              </div>

              <div className="form-grid">
                <Field label="From account" htmlFor="source">
                  <Select
                    id="source"
                    value={draft.sourceAccountId}
                    onChange={(event) => setField('sourceAccountId', event.target.value)}
                  >
                    {accounts.data.accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} · {formatNaira(account.availableBalanceMinor)} available
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Recipient" htmlFor="beneficiary">
                  <div className="row" style={{ gap: 8 }}>
                    <Select
                      id="beneficiary"
                      value={draft.beneficiaryId}
                      onChange={(event) => setField('beneficiaryId', event.target.value)}
                      style={{ flex: 1 }}
                    >
                      <option value="">Choose a beneficiary</option>
                      {(beneficiaries.data?.beneficiaries ?? []).map((beneficiary) => (
                        <option key={beneficiary.id} value={beneficiary.id}>
                          {beneficiary.name} · {beneficiary.bankName}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="secondary"
                      size="sm"
                      iconLeft={<Plus size={14} />}
                      onClick={() => setBeneficiaryModalOpen(true)}
                    >
                      New
                    </Button>
                  </div>
                </Field>

                {selectedBeneficiary ? (
                  <div className="form-field--full">
                    <div className="beneficiary-option" data-selected="true" style={{ cursor: 'default' }}>
                      <span className="avatar avatar--stone" style={{ width: 36, height: 36, fontSize: 11 }}>
                        {selectedBeneficiary.name
                          .split(' ')
                          .map((part) => part.charAt(0))
                          .slice(0, 2)
                          .join('')}
                      </span>
                      <span style={{ flex: 1 }}>
                        <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>
                          {selectedBeneficiary.name}
                        </span>
                        <span className="beneficiary-option__meta">
                          <span>{selectedBeneficiary.bankName}</span>
                          <span className="mono">{selectedBeneficiary.accountNumber}</span>
                        </span>
                      </span>
                      {selectedBeneficiary.coolingOffActive ? (
                        <Badge tone="warning" dot>
                          Cooling off until{' '}
                          {selectedBeneficiary.coolingOffUntil
                            ? formatDateTime(selectedBeneficiary.coolingOffUntil)
                            : 'later'}
                        </Badge>
                      ) : (
                        <Badge tone="success" dot>
                          Verified
                        </Badge>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="form-field--full">
                  <Field label="Amount" htmlFor="amount" hint="Minimum ₦100.00 · Maximum ₦1,000,000.00 per transfer">
                    <div className="input-affix">
                      <span className="input-affix__prefix">₦</span>
                      <input
                        id="amount"
                        inputMode="decimal"
                        className="input input--amount"
                        placeholder="0.00"
                        value={amountInput}
                        onChange={(event) => {
                          const raw = event.target.value.replace(/[^0-9.,]/g, '')
                          setAmountInput(raw)
                          const parsed = parseNairaToMinor(raw)
                          setDraft((current) => ({
                            ...current,
                            amountMinor: parsed ?? 0,
                          }))
                        }}
                      />
                    </div>
                  </Field>
                  <div className="amount-presets" style={{ marginTop: 10 }}>
                    {[1_000_000, 5_000_000, 10_000_000, 25_000_000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="amount-preset"
                        onClick={() => {
                          setAmountInput(String(preset / 100))
                          setDraft((current) => ({ ...current, amountMinor: preset }))
                        }}
                      >
                        ₦{new Intl.NumberFormat('en-NG').format(preset / 100)}
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="When" htmlFor="schedule">
                  <Select
                    id="schedule"
                    value={draft.scheduleType}
                    onChange={(event) => {
                      const scheduleType = event.target.value as TransferDraft['scheduleType']
                      setDraft((current) => ({
                        ...current,
                        scheduleType,
                        scheduledFor:
                          scheduleType === 'immediate'
                            ? null
                            : current.scheduledFor ??
                              new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                      }))
                    }}
                  >
                    <option value="immediate">Send now</option>
                    <option value="scheduled">Schedule for later</option>
                  </Select>
                </Field>

                {draft.scheduleType === 'scheduled' ? (
                  <Field label="Date & time (WAT)" htmlFor="scheduledFor">
                    <input
                      id="scheduledFor"
                      type="datetime-local"
                      className="input"
                      value={
                        draft.scheduledFor
                          ? new Intl.DateTimeFormat('en-CA', {
                              timeZone: 'Africa/Lagos',
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                              hourCycle: 'h23',
                            })
                              .format(new Date(draft.scheduledFor))
                              .replace(', ', 'T')
                          : ''
                      }
                      onChange={(event) => {
                        const iso = watInputToUtcIso(event.target.value)
                        setDraft((current) => ({ ...current, scheduledFor: iso }))
                      }}
                    />
                  </Field>
                ) : null}

                <div className="form-field--full">
                  <Field label="Memo" htmlFor="memo" optional hint="Visible on your statement and receipt.">
                    <Textarea
                      id="memo"
                      maxLength={100}
                      placeholder="What is this for?"
                      value={draft.memo}
                      onChange={(event) => setField('memo', event.target.value)}
                    />
                  </Field>
                </div>
              </div>

              {selectedBeneficiary?.coolingOffActive ? (
                <div className="note-box note-box--amber">
                  <Clock size={15} />
                  <span>
                    This beneficiary is cooling off until{' '}
                    {selectedBeneficiary.coolingOffUntil
                      ? formatDateTime(selectedBeneficiary.coolingOffUntil)
                      : '24 hours after they were added'}
                    . Immediate transfers are blocked; schedule the transfer after that time to proceed.
                  </span>
                </div>
              ) : null}

              {validationError ? <div className="note-box note-box--amber" role="alert">{validationError}</div> : null}
              {submitError ? <div className="note-box note-box--amber" role="alert">{submitError}</div> : null}

              <div className="row-between" style={{ flexWrap: 'wrap' }}>
                <span className="small muted">
                  Your idempotency key is created once and kept in this session.
                </span>
                <Button
                  size="lg"
                  onClick={startRevalidation}
                  loading={step === 'revalidating'}
                  iconRight={<ArrowRight size={16} />}
                >
                  Revalidate & review
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="row-between">
                <div>
                  <h2 className="display-md">
                    {step === 'revalidating' ? 'Checking with the ledger…' : 'Review & confirm'}
                  </h2>
                  <p className="hint" style={{ marginTop: 3 }}>
                    {step === 'revalidating'
                      ? 'Fetching the authoritative balance, fee and availability.'
                      : 'Confirm the details. Nothing has been debited yet.'}
                  </p>
                </div>
                <Badge tone={step === 'revalidating' ? 'warning' : confirmBlocked ? 'danger' : 'success'} dot>
                  {step === 'revalidating' ? 'Revalidating' : confirmBlocked ? 'Blocked' : 'Revalidated'}
                </Badge>
              </div>

              {step === 'revalidating' || !quote ? (
                <div className="surface surface--stone surface--pad stack">
                  <div className="skeleton-stack">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <div key={index} className="row-between">
                        <span className="skeleton skeleton--text" style={{ width: 110 }} />
                        <span className="skeleton skeleton--text" style={{ width: 140 }} />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="review-block">
                    <div className="review-line">
                      <span className="review-line__label">Recipient</span>
                      <span className="review-line__value">
                        {selectedBeneficiary?.name}
                        <div className="tiny muted mono">{selectedBeneficiary?.accountNumber}</div>
                        <div className="tiny muted">{selectedBeneficiary?.bankName}</div>
                      </span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">From</span>
                      <span className="review-line__value">
                        {selectedAccount?.name}
                        <div className="tiny muted mono">{selectedAccount?.number}</div>
                      </span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">Amount</span>
                      <span className="review-line__value mono" style={{ fontSize: 15 }}>
                        {formatNaira(quote.amountMinor)}
                      </span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">Fee</span>
                      <span className="review-line__value mono">{formatNaira(quote.feeMinor)}</span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">Total debit</span>
                      <span className="review-line__value mono">{formatNaira(quote.totalDebitMinor)}</span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">Resulting available balance</span>
                      <span className="review-line__value mono">{formatNaira(quote.resultingBalanceMinor)}</span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">Arrival</span>
                      <span className="review-line__value">
                        {quote.scheduleType === 'scheduled' && quote.scheduledFor
                          ? formatDateTime(quote.scheduledFor)
                          : `Within 5 minutes · ${formatDateTime(quote.estimatedArrivalAt)}`}
                      </span>
                    </div>
                    <div className="review-line">
                      <span className="review-line__label">Memo</span>
                      <span className="review-line__value">{draft.memo || '—'}</span>
                    </div>
                  </div>

                  {confirmBlocked ? (
                    <div className="note-box note-box--amber">
                      <AlertTriangle size={15} />
                      <span>
                        {quote.blockers.map((blocker) => BLOCKER_COPY[blocker] ?? humanize(blocker)).join(' ')}
                      </span>
                    </div>
                  ) : null}

                  {diffs.length > 0 ? (
                    <div className="acceptance-panel">
                      <div className="acceptance-panel__title">
                        <RefreshCw size={15} />
                        Change acceptance required
                      </div>
                      <p className="small" style={{ color: '#7a4c10' }}>
                        The ledger returned different values from your review. Confirm updates only after
                        you explicitly accept them.
                      </p>
                      <div className="diff-table">
                        <div className="diff-row diff-row--head">
                          <span>Field</span>
                          <span>Review</span>
                          <span>Now</span>
                        </div>
                        {diffs.map((diff) => (
                          <div className="diff-row" key={diff.label}>
                            <span>{diff.label}</span>
                            <span className="diff-old">{diff.oldValue}</span>
                            <span className="diff-new">{diff.newValue}</span>
                          </div>
                        ))}
                      </div>
                      <label className="checkbox" style={{ color: '#5f3c0c' }}>
                        <input
                          type="checkbox"
                          checked={accepted}
                          onChange={(event) => setAccepted(event.target.checked)}
                        />
                        <span>I accept the updated balance, fee and availability above.</span>
                      </label>
                    </div>
                  ) : null}

                  {submitError ? <div className="note-box note-box--amber" role="alert">{submitError}</div> : null}

                  <div className="row-between" style={{ flexWrap: 'wrap' }}>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setStep('draft')
                        setQuote(null)
                        setBaseline(null)
                        setAccepted(false)
                        setSubmitError(null)
                      }}
                      iconLeft={<ArrowLeft size={15} />}
                    >
                      Edit details
                    </Button>
                    <Button
                      size="lg"
                      onClick={() => submit.mutate()}
                      loading={step === 'submitting'}
                      disabled={!canConfirm}
                      iconLeft={<Lock size={15} />}
                    >
                      {confirmBlocked ? 'Resolve blockers' : needsAcceptance && !accepted ? 'Accept changes to confirm' : 'Confirm transfer'}
                    </Button>
                  </div>

                  <div className="row" style={{ gap: 8, fontSize: 11, color: 'var(--slate)' }}>
                    <ShieldCheck size={14} style={{ color: 'var(--green)' }} />
                    Submitting sends this intent, the accepted values and your idempotency key. If the
                    network drops, retry reuses the same key.
                  </div>
                </>
              )}
            </>
          )}
        </section>

        <aside className="transfer-side">
          <section className="surface surface--pad stack">
            <div className="row-between">
              <h3 className="section-title">Transfer summary</h3>
              <Badge tone={quote ? 'success' : 'neutral'}>{quote ? 'Authoritative' : 'Preview'}</Badge>
            </div>
            <div className="review-block">
              <div className="review-line">
                <span className="review-line__label">Amount</span>
                <span className="review-line__value mono">
                  {formatNaira(quote?.amountMinor ?? draft.amountMinor)}
                </span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Fee</span>
                <span className="review-line__value mono">{formatNaira(quote?.feeMinor ?? feePreview)}</span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Total</span>
                <span className="review-line__value mono">
                  {formatNaira(quote?.totalDebitMinor ?? totalPreview)}
                </span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Available after</span>
                <span className={`review-line__value mono ${quote && quote.resultingBalanceMinor < 0 ? 'text-red' : ''}`}>
                  {formatNaira(
                    quote?.resultingBalanceMinor ??
                      (selectedAccount ? selectedAccount.availableBalanceMinor - totalPreview : 0),
                  )}
                </span>
              </div>
            </div>
            <div className="note-box">
              <Info size={15} />
              <span>
                Pending debit holds are excluded from available balance. Moving money into a pending
                state can reduce what you can send.
              </span>
            </div>
          </section>

          <section className="surface surface--pad stack">
            <div className="row-between">
              <span className="eyebrow">Idempotency</span>
              <ShieldCheck size={15} style={{ color: 'var(--green)' }} />
            </div>
            <p className="tiny muted" style={{ lineHeight: 1.65 }}>
              Generated once for this draft and persisted in sessionStorage. A refresh or retry cannot
              create a duplicate debit.
            </p>
            <CopyField value={draft.idempotencyKey} label="Copy idempotency key" />
          </section>

          <section className="surface surface--pad stack">
            <div className="row" style={{ gap: 9 }}>
              <Clock size={16} style={{ color: 'var(--brass-deep)' }} />
              <span className="section-title">Timing</span>
            </div>
            <p className="small muted">
              Immediate transfers settle in seconds; scheduled transfers hold funds until the scheduled
              time. All dates are stored in UTC and shown in WAT.
            </p>
            <div className="row" style={{ gap: 8 }}>
              <Badge tone="neutral">WAT</Badge>
              <Badge tone="neutral">UTC storage</Badge>
            </div>
          </section>
        </aside>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2 className="section-title">Recent transfers</h2>
            <p className="hint">Tap a transfer to see its timeline and reference.</p>
          </div>
        </div>
        {recentTransfers.isPending ? (
          <div className="skeleton-row">
            <span className="skeleton skeleton--circle" style={{ width: 36, height: 36 }} />
            <span className="skeleton skeleton--text" style={{ width: 220 }} />
          </div>
        ) : (recentTransfers.data?.transfers.length ?? 0) === 0 ? (
          <EmptyState
            title="No transfers yet"
            description="Your first Kora transfer will appear here."
            icon={<Send size={20} />}
          />
        ) : (
          <div className="tx-list">
            {recentTransfers.data?.transfers.map((transfer) => (
              <Link
                key={transfer.id}
                to="/transfers/$transferId"
                params={{ transferId: transfer.id }}
                className="tx-row"
              >
                <span className="icon-circle">
                  <Send size={16} />
                </span>
                <span className="tx-row__main">
                  <span className="tx-row__title">{transfer.beneficiary.name}</span>
                  <span className="tx-row__meta">
                    <span>{transfer.beneficiary.bankName}</span>
                    <span aria-hidden>·</span>
                    <span className="mono">{transfer.reference}</span>
                  </span>
                </span>
                <span className="tx-row__amount">
                  <span className="tx-row__amount-value">{formatNaira(transfer.amountMinor)}</span>
                  {transfer.scheduleType === 'scheduled' ? (
                    <Badge tone="warning" dot>
                      Scheduled
                    </Badge>
                  ) : (
                    <StatusBadge status={transfer.status} />
                  )}
                </span>
                <ChevronRight size={15} style={{ color: 'var(--slate-light)' }} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <NewBeneficiaryModal
        open={beneficiaryModalOpen}
        onClose={() => setBeneficiaryModalOpen(false)}
        onCreated={(beneficiary) => {
          setDraft((current) => ({ ...current, beneficiaryId: beneficiary.id }))
          void client.invalidateQueries({ queryKey: queryKeys.beneficiaries })
          setBeneficiaryModalOpen(false)
          toast.success('Beneficiary added', 'New beneficiaries have a 24-hour cooling-off window.')
        }}
      />
    </div>
  )
}

function NewBeneficiaryModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (beneficiary: Beneficiary) => void
}) {
  const [form, setForm] = useState({ name: '', bankCode: '', accountNumber: '', nickname: '' })
  const [error, setError] = useState<string | null>(null)

  const banks = useQuery({
    queryKey: queryKeys.banks,
    queryFn: fetchBanks,
    enabled: open,
    staleTime: 60 * 60_000,
  })

  const create = useMutation({
    mutationFn: createBeneficiary,
    onSuccess: (response) => {
      onCreated(response.beneficiary)
      setForm({ name: '', bankCode: '', accountNumber: '', nickname: '' })
      setError(null)
    },
    onError: (mutationError) => {
      setError(mutationError instanceof Error ? mutationError.message : 'Could not add beneficiary.')
    },
  })

  const bank = banks.data?.banks.find((item) => item.code === form.bankCode)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add beneficiary"
      description="Beneficiaries are protected by a 24-hour cooling-off on their first transfer."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} iconLeft={<X size={15} />}>
            Cancel
          </Button>
          <Button
            loading={create.isPending}
            iconLeft={<Plus size={15} />}
            onClick={() => {
              setError(null)
              if (!form.name || !bank || form.accountNumber.length !== 10) {
                setError('Enter a name, bank and 10-digit account number.')
                return
              }
              create.mutate({
                name: form.name,
                bankName: bank.name,
                bankCode: bank.code,
                accountNumber: form.accountNumber,
                nickname: form.nickname || undefined,
              })
            }}
          >
            Add beneficiary
          </Button>
        </>
      }
    >
      <div className="stack">
        <Field label="Beneficiary name" htmlFor="bene-name">
          <TextInput
            id="bene-name"
            value={form.name}
            placeholder="e.g. Tunde Adeyemi"
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </Field>
        <Field label="Bank" htmlFor="bene-bank">
          <Select
            id="bene-bank"
            value={form.bankCode}
            onChange={(event) => setForm((current) => ({ ...current, bankCode: event.target.value }))}
          >
            <option value="">Choose a bank</option>
            {(banks.data?.banks ?? []).map((item) => (
              <option key={`${item.code}-${item.name}`} value={item.code}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Account number" htmlFor="bene-account" hint="10-digit NUBAN">
          <TextInput
            id="bene-account"
            className="input--mono"
            inputMode="numeric"
            maxLength={10}
            value={form.accountNumber}
            onChange={(event) =>
              setForm((current) => ({ ...current, accountNumber: event.target.value.replace(/\D/g, '') }))
            }
          />
        </Field>
        <Field label="Nickname" htmlFor="bene-nickname" optional>
          <TextInput
            id="bene-nickname"
            value={form.nickname}
            placeholder="e.g. Tunde"
            onChange={(event) => setForm((current) => ({ ...current, nickname: event.target.value }))}
          />
        </Field>
        <div className="note-box">
          <Building2 size={15} />
          <span>Bank directory is provided by Kora. Verify the account name before sending money.</span>
        </div>
        {error ? <div className="note-box note-box--amber" role="alert">{error}</div> : null}
        <p className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <UserRound size={13} />
          Your beneficiary list is private to your profile.
        </p>
      </div>
    </Modal>
  )
}
