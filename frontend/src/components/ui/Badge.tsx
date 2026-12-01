import type { ReactNode } from 'react'
import type { StatusTone } from '../../lib/status'

export interface BadgeProps {
  tone?: StatusTone
  children: ReactNode
  dot?: boolean
  className?: string
}

export function Badge({ tone = 'neutral', children, dot = false, className = '' }: BadgeProps) {
  return (
    <span className={`badge badge--${tone} ${className}`.trim()}>
      {dot ? <span className="badge__dot" aria-hidden /> : null}
      {children}
    </span>
  )
}
