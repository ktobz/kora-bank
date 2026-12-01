import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Car,
  Film,
  HeartPulse,
  Landmark,
  Receipt,
  ShoppingBag,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { formatNaira } from '../../lib/money'
import { formatDateTime } from '../../lib/dates'
import { truncate } from '../../lib/format'
import { StatusBadge } from '../ui/StatusBadge'
import type { Transaction } from '../../types'

function iconFor(transaction: Transaction): ReactNode {
  if (transaction.type === 'transfer' || transaction.type === 'transfer_fee') return <ArrowUpRight size={17} />
  if (transaction.type === 'incoming_transfer') return <ArrowDownLeft size={17} />
  if (transaction.type === 'salary' || transaction.type === 'deposit') return <Banknote size={17} />

  switch (transaction.category) {
    case 'groceries':
      return <ShoppingBag size={17} />
    case 'dining':
      return <Utensils size={17} />
    case 'transport':
      return <Car size={17} />
    case 'housing':
      return <Landmark size={17} />
    case 'utilities':
      return <Zap size={17} />
    case 'health':
      return <HeartPulse size={17} />
    case 'subscriptions':
      return <Film size={17} />
    case 'fees':
      return <Receipt size={17} />
    case 'savings':
      return <Wallet size={17} />
    default:
      return transaction.direction === 'credit' ? <ArrowDownLeft size={17} /> : <ShoppingBag size={17} />
  }
}

export function TransactionRow({ transaction }: { transaction: Transaction }) {
  const credit = transaction.direction === 'credit'
  const amountClass = !['posted', 'pending'].includes(transaction.status)
    ? 'tx-row__amount-value--failed'
    : transaction.status === 'pending'
      ? 'tx-row__amount-value--pending'
      : credit
        ? 'tx-row__amount-value--credit'
        : ''

  return (
    <div className="tx-row">
      <span className={`icon-circle ${credit ? 'icon-circle--credit' : 'icon-circle--debit'}`}>
        {iconFor(transaction)}
      </span>
      <div className="tx-row__main">
        <div className="tx-row__title">{truncate(transaction.description, 56)}</div>
        <div className="tx-row__meta">
          <span>{truncate(transaction.counterpartyName ?? transaction.category ?? 'Kora', 26)}</span>
          <span aria-hidden>·</span>
          <span className="mono" style={{ fontSize: 10.5 }}>
            {transaction.reference}
          </span>
        </div>
      </div>
      <div className="tx-row__amount">
        <span className={`tx-row__amount-value ${amountClass}`.trim()}>
          {credit ? '+' : '−'}
          {formatNaira(transaction.amountMinor)}
        </span>
        {transaction.feeMinor > 0 ? (
          <span className="tiny faint">Fee {formatNaira(transaction.feeMinor)}</span>
        ) : transaction.status !== 'posted' ? (
          <StatusBadge status={transaction.status} />
        ) : null}
        <span className="tx-row__date">{formatDateTime(transaction.occurredAt)}</span>
      </div>
    </div>
  )
}
