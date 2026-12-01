import { formatNaira } from '../../lib/money'

export interface MoneyProps {
  minor: number
  signed?: boolean
  decimals?: 0 | 2
  className?: string
  colored?: boolean
}

export function Money({ minor, signed = false, decimals = 2, className = '', colored = false }: MoneyProps) {
  const tone = minor < 0 ? 'text-red' : colored ? 'text-green' : ''

  return (
    <span className={`tnum ${tone} ${className}`.trim()}>
      {formatNaira(minor, { signed, decimals })}
    </span>
  )
}
