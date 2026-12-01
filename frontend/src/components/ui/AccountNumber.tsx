import { formatAccountNumber } from '../../lib/format'

export function AccountNumber({ number, className = '' }: { number: string; className?: string }) {
  return (
    <span className={`mono ${className}`.trim()} aria-label={`Account number ${number}`}>
      {formatAccountNumber(number)}
    </span>
  )
}
