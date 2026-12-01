import { formatDayLabel } from '../../lib/dates'
import { EmptyState } from '../ui/States'
import { ReceiptText } from 'lucide-react'
import { TransactionRow } from './TransactionRow'
import type { Transaction } from '../../types'

export function TransactionList({
  transactions,
  emptyTitle = 'No transactions yet',
  emptyDescription = 'Your activity will appear here as money moves.',
}: {
  transactions: Transaction[]
  emptyTitle?: string
  emptyDescription?: string
}) {
  if (transactions.length === 0) {
    return <EmptyState icon={<ReceiptText size={20} />} title={emptyTitle} description={emptyDescription} />
  }

  let lastDay = ''

  return (
    <div className="tx-list">
      {transactions.map((transaction) => {
        const day = formatDayLabel(transaction.occurredAt)
        const showDay = day !== lastDay
        lastDay = day

        return (
          <div key={transaction.id}>
            {showDay ? <div className="tx-group__label">{day}</div> : null}
            <TransactionRow transaction={transaction} />
          </div>
        )
      })}
    </div>
  )
}
