import { useState } from 'react'
import type { ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  BadgeCheck,
  CreditCard,
  Globe,
  Plane,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Snowflake,
  Sun,
  Wifi,
} from 'lucide-react'
import {
  createCard,
  fetchCards,
  freezeCard,
  replaceCard,
  setTravelNotice,
  simulateCharge,
  unfreezeCard,
  updateCard,
} from '../../features/cards/api'
import { useAccountsQuery } from '../../features/accounts/hooks'
import { queryKeys } from '../../lib/queryKeys'
import { ApiError } from '../../lib/api'
import { formatNaira, parseNairaToMinor } from '../../lib/money'
import { formatDate } from '../../lib/dates'
import { watInputToUtcIso } from '../../lib/dates'
import type { Card } from '../../types'
import { CardsSkeleton } from '../../components/data/Skeletons'
import { EmptyState, ErrorState } from '../../components/ui/States'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Switch, Field, TextInput, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

export const Route = createFileRoute('/_app/cards')({
  component: CardsPage,
})

function CardsPage() {
  const client = useQueryClient()
  const toast = useToast()
  const cards = useQuery({ queryKey: queryKeys.cards, queryFn: fetchCards, staleTime: 10_000 })
  const accounts = useAccountsQuery()

  const [travelCard, setTravelCard] = useState<Card | null>(null)
  const [limitCard, setLimitCard] = useState<Card | null>(null)
  const [simulateCard, setSimulateCard] = useState<Card | null>(null)
  const [replaceTarget, setReplaceTarget] = useState<Card | null>(null)
  const [orderOpen, setOrderOpen] = useState(false)
  const [orderForm, setOrderForm] = useState<{
    accountId: string
    cardType: 'virtual' | 'physical'
    brand: 'verve' | 'mastercard'
  }>({ accountId: '', cardType: 'virtual', brand: 'verve' })

  const invalidate = () => void client.invalidateQueries({ queryKey: queryKeys.cards })

  const toggleFreeze = useMutation({
    mutationFn: (payload: { card: Card; freeze: boolean }) =>
      payload.freeze ? freezeCard(payload.card.id) : unfreezeCard(payload.card.id),
    onSuccess: (_data, variables) => {
      invalidate()
      toast.success(
        variables.freeze ? 'Card frozen' : 'Card unfrozen',
        `Ending ${variables.card.last4} · ${variables.freeze ? 'declines until unfrozen' : 'ready to spend'}.`,
      )
    },
    onError: (error) =>
      toast.error('Card update failed', error instanceof Error ? error.message : 'Try again.'),
  })

  const controls = useMutation({
    mutationFn: (payload: { card: Card; key: keyof Card['controls']; value: boolean }) =>
      updateCard(payload.card.id, {
        controls: { ...payload.card.controls, [payload.key]: payload.value },
      }),
    onSuccess: () => invalidate(),
    onError: (error) =>
      toast.error('Could not update controls', error instanceof Error ? error.message : 'Try again.'),
  })

  const orderCard = useMutation({
    mutationFn: createCard,
    onSuccess: (response) => {
      invalidate()
      setOrderOpen(false)
      toast.success(
        'Card issued',
        `New ${response.card.cardType} card ending ${response.card.last4} is active.`,
      )
    },
    onError: (error) =>
      toast.error('Could not issue card', error instanceof Error ? error.message : 'Try again.'),
  })

  const replace = useMutation({
    mutationFn: (card: Card) => replaceCard(card.id),
    onSuccess: (response) => {
      invalidate()
      setReplaceTarget(null)
      toast.success(
        'Replacement issued',
        `New ${response.card.cardType} card ending ${response.card.last4} is active. The old card is cancelled.`,
      )
    },
    onError: (error) =>
      toast.error('Replacement failed', error instanceof Error ? error.message : 'Try again.'),
  })

  if (cards.isPending) return <CardsSkeleton />

  if (cards.isError) {
    return (
      <div className="content">
        <ErrorState
          title="Cards unavailable"
          message={cards.error instanceof Error ? cards.error.message : 'We could not load your cards.'}
          onRetry={() => void cards.refetch()}
        />
      </div>
    )
  }

  const items = cards.data?.cards ?? []

  return (
    <div className="content">
      <PageHeader
        eyebrow="Cards & controls"
        title="Cards, with a kill switch."
        description="Freeze instantly, shape where each card can be used, and let velocity counters freeze abnormal spend automatically."
        actions={
          <div className="row" style={{ gap: 10 }}>
            <Badge tone="success" dot>
              {items.filter((card) => card.status === 'active').length} active
            </Badge>
            <Button
              size="sm"
              iconLeft={<Plus size={14} />}
              disabled={!accounts.data?.accounts.length}
              onClick={() => {
                const primary =
                  accounts.data?.accounts.find((account) => account.isPrimary) ??
                  accounts.data?.accounts[0]
                setOrderForm({
                  accountId: primary?.id ?? '',
                  cardType: 'virtual',
                  brand: 'verve',
                })
                setOrderOpen(true)
              }}
            >
              Order card
            </Button>
          </div>
        }
      />

      {items.length === 0 ? (
        <div className="surface">
          <EmptyState
            title="No cards yet"
            description="Your Kora cards will appear here once issued."
            icon={<CreditCard size={20} />}
          />
        </div>
      ) : (
        <>
          <div className="cards-grid">
            {items.map((card) => (
              <div
                key={card.id}
                className={`payment-card ${card.status !== 'active' ? 'payment-card--frozen' : ''} ${
                  card.brand === 'mastercard' ? 'payment-card--savings' : ''
                }`}
              >
                <div className="payment-card__top">
                  <div>
                    <div className="payment-card__brand">Kora {card.brand === 'mastercard' ? 'Gold' : 'Verve'}</div>
                    <div className="payment-card__type">
                      {card.cardType === 'virtual' ? 'Virtual' : 'Physical'} · {card.accountName}
                    </div>
                  </div>
                  <div className="payment-card__chip" aria-hidden />
                </div>
                <div className="payment-card__number">
                  <span>••••</span>
                  <span>••••</span>
                  <span>••••</span>
                  <span>{card.last4}</span>
                </div>
                <div className="payment-card__footer">
                  <div>
                    <div className="payment-card__label">Card holder</div>
                    <div className="payment-card__value">{card.nameOnCard}</div>
                  </div>
                  <div>
                    <div className="payment-card__label">Expires</div>
                    <div className="payment-card__value">
                      {String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="payment-card__label">Status</div>
                    <div
                      className="payment-card__value"
                      style={{ color: card.status === 'active' ? '#9fd6bb' : '#f0c98d' }}
                    >
                      ● {card.status.toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid-2">
            {items.map((card) => (
              <section key={card.id} className="surface surface--pad stack">
                <div className="row-between">
                  <div className="row">
                    <span className="card-visual-mini">••{card.last4}</span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>
                        {card.accountName} · {card.brand}
                      </div>
                      <div className="tiny muted">
                        {card.cardType === 'virtual' ? 'Virtual' : 'Physical'} · Expires {card.expMonth}/
                        {card.expYear}
                      </div>
                    </div>
                  </div>
                  <Badge tone={card.status === 'active' ? 'success' : 'danger'} dot>
                    {card.status}
                  </Badge>
                </div>

                <div className="row-between">
                  <div className="micro-stat">
                    <span className="micro-stat__label">Spend limit</span>
                    <span className="micro-stat__value">{formatNaira(card.spendLimitMinor)}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconLeft={<Settings2 size={14} />}
                    onClick={() => setLimitCard(card)}
                  >
                    Adjust
                  </Button>
                </div>

                <div className="card-controls">
                  <ControlRow
                    icon={<Wifi size={15} />}
                    title="Online payments"
                    description="Web and in-app checkout"
                    checked={card.controls.online}
                    disabled={controls.isPending || card.status !== 'active'}
                    onChange={(value) => controls.mutate({ card, key: 'online', value })}
                  />
                  <ControlRow
                    icon={<CreditCard size={15} />}
                    title="ATM withdrawals"
                    description="Cash at Nigerian ATMs"
                    checked={card.controls.atm}
                    disabled={controls.isPending || card.status !== 'active'}
                    onChange={(value) => controls.mutate({ card, key: 'atm', value })}
                  />
                  <ControlRow
                    icon={<Globe size={15} />}
                    title="International"
                    description="Card use outside Nigeria"
                    checked={card.controls.international}
                    disabled={controls.isPending || card.status !== 'active'}
                    onChange={(value) => controls.mutate({ card, key: 'international', value })}
                  />
                  <ControlRow
                    icon={<Sun size={15} />}
                    title="Contactless"
                    description="Tap to pay"
                    checked={card.controls.contactless}
                    disabled={controls.isPending || card.status !== 'active'}
                    onChange={(value) => controls.mutate({ card, key: 'contactless', value })}
                  />
                </div>

                {card.travelNotice ? (
                  <div className="note-box">
                    <Plane size={15} />
                    <span>
                      Travel notice · {card.travelNotice.country} ·{" "}
                      {formatDate(card.travelNotice.startsAt)} — {formatDate(card.travelNotice.endsAt)}
                    </span>
                  </div>
                ) : null}

                <div className="card-actions">
                  <Button
                    variant={card.status === 'active' ? 'danger' : 'secondary'}
                    size="sm"
                    iconLeft={<Snowflake size={14} />}
                    loading={toggleFreeze.isPending}
                    disabled={card.status === 'cancelled'}
                    onClick={() => toggleFreeze.mutate({ card, freeze: card.status === 'active' })}
                  >
                    {card.status === 'cancelled'
                      ? 'Cancelled'
                      : card.status === 'active'
                        ? 'Freeze card'
                        : 'Unfreeze card'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    iconLeft={<Plane size={14} />}
                    onClick={() => setTravelCard(card)}
                    disabled={card.status !== 'active'}
                  >
                    Travel notice
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconLeft={<RefreshCw size={13} />}
                    onClick={() => setReplaceTarget(card)}
                    disabled={card.status === 'cancelled'}
                  >
                    Replace
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconLeft={<Play size={13} />}
                    onClick={() => setSimulateCard(card)}
                    disabled={card.status !== 'active'}
                  >
                    Test charge
                  </Button>
                </div>

                <p className="tiny muted" style={{ display: 'flex', gap: 6 }}>
                  <BadgeCheck size={13} style={{ color: 'var(--green)', flex: 'none' }} />
                  Velocity counters: 5/min · 20/hr · 60/day. Exceeding any window auto-freezes the card.
                </p>
              </section>
            ))}
          </div>
        </>
      )}

      <TravelModal key={travelCard?.id} card={travelCard} onClose={() => setTravelCard(null)} onSaved={invalidate} />
      <LimitModal key={limitCard?.id} card={limitCard} onClose={() => setLimitCard(null)} onSaved={invalidate} />
      <SimulateModal
        key={simulateCard?.id}
        card={simulateCard}
        onClose={() => setSimulateCard(null)}
        onResult={(error) => {
          invalidate()
          if (error) {
            toast.error(error.code === 'card_velocity_exceeded' ? 'Card auto-frozen' : 'Charge declined', error.message)
          } else {
            toast.success('Test charge posted', 'The card was charged successfully.')
          }
        }}
      />
      <Modal
        key={replaceTarget?.id}
        open={Boolean(replaceTarget)}
        onClose={() => setReplaceTarget(null)}
        title="Replace this card"
        description="A new card number is issued immediately. The current card is cancelled and cannot be reused."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReplaceTarget(null)}>
              Keep current card
            </Button>
            <Button
              loading={replace.isPending}
              iconLeft={<RefreshCw size={14} />}
              onClick={() => replaceTarget && replace.mutate(replaceTarget)}
            >
              Issue replacement
            </Button>
          </>
        }
      >
        {replaceTarget ? (
          <div className="stack">
            <div className="review-block">
              <div className="review-line">
                <span className="review-line__label">Current card</span>
                <span className="review-line__value mono">•••• {replaceTarget.last4}</span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Format</span>
                <span className="review-line__value">
                  {replaceTarget.cardType === 'virtual' ? 'Virtual' : 'Physical'} · {replaceTarget.brand}
                </span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Linked account</span>
                <span className="review-line__value">{replaceTarget.accountName}</span>
              </div>
              <div className="review-line">
                <span className="review-line__label">Spend limit</span>
                <span className="review-line__value tnum">{formatNaira(replaceTarget.spendLimitMinor)}</span>
              </div>
            </div>
            <div className="note-box note-box--amber">
              <AlertTriangle size={15} />
              <span>
                The old card is cancelled instantly. Standing orders and saved card details will need the
                new number.
              </span>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={orderOpen}
        onClose={() => setOrderOpen(false)}
        title="Order a Kora card"
        description="Choose the account to fund and the card format. You can freeze or replace it at any time."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOrderOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={orderCard.isPending}
              disabled={!orderForm.accountId}
              iconLeft={<Plus size={14} />}
              onClick={() => orderCard.mutate(orderForm)}
            >
              Issue card
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Funding account" htmlFor="order-account">
            <Select
              id="order-account"
              value={orderForm.accountId}
              onChange={(event) => setOrderForm((current) => ({ ...current, accountId: event.target.value }))}
            >
              <option value="">Choose an account</option>
              {(accounts.data?.accounts ?? []).map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {account.number} · {formatNaira(account.availableBalanceMinor)} available
                </option>
              ))}
            </Select>
          </Field>
          <div className="form-grid">
            <Field label="Format" htmlFor="order-type">
              <Select
                id="order-type"
                value={orderForm.cardType}
                onChange={(event) =>
                  setOrderForm((current) => ({
                    ...current,
                    cardType: event.target.value as 'virtual' | 'physical',
                  }))
                }
              >
                <option value="virtual">Virtual · instant</option>
                <option value="physical">Physical · delivered</option>
              </Select>
            </Field>
            <Field label="Network" htmlFor="order-brand">
              <Select
                id="order-brand"
                value={orderForm.brand}
                onChange={(event) =>
                  setOrderForm((current) => ({
                    ...current,
                    brand: event.target.value as 'verve' | 'mastercard',
                  }))
                }
              >
                <option value="verve">Verve</option>
                <option value="mastercard">Mastercard</option>
              </Select>
            </Field>
          </div>
          <div className="note-box">
            <ShieldCheck size={15} />
            <span>
              Cards inherit your available balance controls. The default authorisation limit is ₦
              {new Intl.NumberFormat('en-NG').format(500_000)} and can be adjusted after issue.
            </span>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function ControlRow({
  icon,
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  icon: ReactNode
  title: string
  description: string
  checked: boolean
  disabled: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="card-control-row">
      <div className="row" style={{ gap: 10 }}>
        <span className="icon-circle icon-circle--sm">{icon}</span>
        <div className="card-control-row__text">
          <span className="card-control-row__title">{title}</span>
          <span className="card-control-row__desc">{description}</span>
        </div>
      </div>
      <Switch checked={checked} onChange={onChange} disabled={disabled} ariaLabel={`${title} toggle`} />
    </div>
  )
}

function TravelModal({
  card,
  onClose,
  onSaved,
}: {
  card: Card | null
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [country, setCountry] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: (payload: { cardId: string; country: string; startsAt: string; endsAt: string }) =>
      setTravelNotice(payload.cardId, payload),
    onSuccess: () => {
      toast.success('Travel notice saved', 'International payments are enabled for those dates.')
      onSaved()
      onClose()
      setCountry('')
      setStartsAt('')
      setEndsAt('')
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : 'Could not save notice.'),
  })

  if (!card) return null

  return (
    <Modal
      open
      onClose={onClose}
      title="Travel notice"
      description={`Temporarily allow international charges on card ending ${card.last4}.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            onClick={() => {
              setError(null)
              const startIso = watInputToUtcIso(startsAt)
              const endIso = watInputToUtcIso(endsAt)
              if (!country || !startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
                setError('Enter a country and a valid date range.')
                return
              }
              mutation.mutate({ cardId: card.id, country, startsAt: startIso, endsAt: endIso })
            }}
          >
            Save notice
          </Button>
        </>
      }
    >
      <div className="stack">
        <Field label="Destination country" htmlFor="travel-country">
          <TextInput
            id="travel-country"
            value={country}
            placeholder="e.g. United Kingdom"
            onChange={(event) => setCountry(event.target.value)}
          />
        </Field>
        <div className="form-grid">
          <Field label="Starts (WAT)" htmlFor="travel-start">
            <input
              id="travel-start"
              type="datetime-local"
              className="input"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
            />
          </Field>
          <Field label="Ends (WAT)" htmlFor="travel-end">
            <input
              id="travel-end"
              type="datetime-local"
              className="input"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
            />
          </Field>
        </div>
        {error ? <div className="note-box note-box--amber" role="alert">{error}</div> : null}
        <div className="note-box">
          <Plane size={15} />
          <span>International controls stay off outside this window automatically.</span>
        </div>
      </div>
    </Modal>
  )
}

function LimitModal({
  card,
  onClose,
  onSaved,
}: {
  card: Card | null
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const [value, setValue] = useState(card ? String(card.spendLimitMinor / 100) : '')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: (payload: { cardId: string; minor: number; controls: Card['controls'] }) =>
      updateCard(payload.cardId, { controls: payload.controls, spendLimitMinor: payload.minor }),
    onSuccess: () => {
      toast.success('Spend limit updated', 'New limit applies to the next authorisation.')
      onSaved()
      onClose()
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : 'Could not update limit.'),
  })

  if (!card) return null

  return (
    <Modal
      open
      onClose={onClose}
      title="Adjust spend limit"
      description={`Card ending ${card.last4} · currently ${formatNaira(card.spendLimitMinor)} per authorisation.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            onClick={() => {
              setError(null)
              const parsed = parseNairaToMinor(value)
              if (parsed === null || parsed < 10_000 || parsed > 500_000_000) {
                setError('Enter between ₦100.00 and ₦5,000,000.00.')
                return
              }
              mutation.mutate({ cardId: card.id, minor: parsed, controls: card.controls })
            }}
          >
            Save limit
          </Button>
        </>
      }
    >
      <Field label="Limit per authorisation" htmlFor="card-limit">
        <div className="input-affix">
          <span className="input-affix__prefix">₦</span>
          <TextInput
            id="card-limit"
            className="input--mono"
            inputMode="decimal"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
      </Field>
      {error ? <div className="note-box note-box--amber" role="alert">{error}</div> : null}
    </Modal>
  )
}

function SimulateModal({
  card,
  onClose,
  onResult,
}: {
  card: Card | null
  onClose: () => void
  onResult: (error: ApiError | null) => void
}) {
  const [amount, setAmount] = useState('2500')
  const [merchant, setMerchant] = useState('Shoprite Lekki')
  const [channel, setChannel] = useState<'online' | 'atm' | 'pos'>('online')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: (payload: { cardId: string; amountMinor: number; merchant: string; channel: 'online' | 'atm' | 'pos' }) =>
      simulateCharge(payload.cardId, payload),
    onSuccess: () => {
      onResult(null)
      onClose()
    },
    onError: (mutationError) => {
      const apiError = mutationError instanceof ApiError ? mutationError : new ApiError(0, 'error', 'Charge failed.')
      setError(apiError.message)
      onResult(apiError)
    },
  })

  if (!card) return null

  return (
    <Modal
      open
      onClose={onClose}
      title="Test a card charge"
      description="Sandbox charge against this card. It posts to the ledger and exercises velocity + controls."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            iconLeft={<Play size={14} />}
            onClick={() => {
              setError(null)
              const parsed = parseNairaToMinor(amount)
              if (parsed === null || parsed <= 0) {
                setError('Enter a valid amount.')
                return
              }
              mutation.mutate({ cardId: card.id, amountMinor: parsed, merchant, channel })
            }}
          >
            Authorise charge
          </Button>
        </>
      }
    >
      <div className="stack">
        <div className="note-box note-box--amber">
          <AlertTriangle size={15} />
          <span>
            Six rapid charges will trip the per-minute velocity counter and auto-freeze this card. Use
            Unfreeze to restore it.
          </span>
        </div>
        <Field label="Amount" htmlFor="sim-amount">
          <TextInput
            id="sim-amount"
            className="input--mono"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
        <Field label="Merchant" htmlFor="sim-merchant">
          <TextInput
            id="sim-merchant"
            value={merchant}
            onChange={(event) => setMerchant(event.target.value)}
          />
        </Field>
        <Field label="Channel" htmlFor="sim-channel">
          <Select
            id="sim-channel"
            value={channel}
            onChange={(event) => setChannel(event.target.value as 'online' | 'atm' | 'pos')}
          >
            <option value="online">Online</option>
            <option value="pos">POS</option>
            <option value="atm">ATM</option>
          </Select>
        </Field>
        {error ? <div className="note-box note-box--amber" role="alert">{error}</div> : null}
      </div>
    </Modal>
  )
}
