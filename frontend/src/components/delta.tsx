import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

// Evolution since January 1st 2026: ▲ in ink when better, ▼ in the red spot.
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
      <span className={cn('text-xs text-ink-3', className)}>nouveau</span>
    )
  }
  const rounded = Math.round(value)
  if (rounded === 0) {
    return <span className={cn('text-xs text-ink-3', className)}>stable</span>
  }
  const up = rounded > 0
  return (
    <span
      className={cn(
        'text-xs font-bold whitespace-nowrap',
        up ? 'text-ink' : 'text-signal-text',
        className,
      )}
    >
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      <span className="sr-only">{up ? 'en hausse de' : 'en baisse de'}</span>{' '}
      {formatNumber(Math.abs(rounded))}
      {suffix}
    </span>
  )
}
