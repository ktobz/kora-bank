import type { CSSProperties } from 'react'

export function Skeleton({
  width,
  height = 14,
  circle = false,
  className = '',
  style,
}: {
  width?: number | string
  height?: number | string
  circle?: boolean
  className?: string
  style?: CSSProperties
}) {
  return (
    <span
      aria-hidden
      className={`skeleton ${circle ? 'skeleton--circle' : ''} ${className}`.trim()}
      style={{ width, height, display: 'inline-block', ...style }}
    />
  )
}

export function SkeletonText({ lines = 3, widths }: { lines?: number; widths?: (number | string)[] }) {
  return (
    <span className="skeleton-stack" style={{ width: '100%' }}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          height={12}
          width={widths?.[index] ?? (index === lines - 1 ? '62%' : '100%')}
        />
      ))}
    </span>
  )
}

export function SkeletonCircle({ size = 38 }: { size?: number }) {
  return <Skeleton circle width={size} height={size} />
}
