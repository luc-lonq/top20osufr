import { cn } from '@/lib/utils'

const MEDALS = ['bg-medal-gold', 'bg-medal-silver', 'bg-medal-bronze']

export function TopRank({ rank }: { rank: number }) {
  const medal = MEDALS[rank - 1]
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      {medal && (
        <span aria-hidden className={cn('h-4 w-1 rounded-full', medal)} />
      )}
      #{rank}
    </span>
  )
}
