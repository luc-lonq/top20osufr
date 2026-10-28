import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

// Evolution since January 1st 2026: ▲ in blue when better, ▼ in red.
export function Delta({
  value,
  suffix = '',
  className,
}: {
  value: number | null
  suffix?: string
  className?: string
}) {
  if (value === null) {
    return (
      <span className={cn('font-mono text-xs text-muted-foreground', className)}>
        nouveau
      </span>
    )
  }
  const rounded = Math.round(value)
  if (rounded === 0) {
    return (
      <span className={cn('font-mono text-xs text-muted-foreground', className)}>
        =
      </span>
    )
  }
  const up = rounded > 0
  return (
    <span
      className={cn(
        'font-mono text-xs font-bold',
        up ? 'text-primary' : 'text-secondary',
        className,
      )}
    >
      {up ? '▲' : '▼'} {formatNumber(Math.abs(rounded))}
      {suffix}
    </span>
  )
}
