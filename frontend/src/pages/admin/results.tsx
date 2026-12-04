import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { api, type Result } from '@/lib/api'
import { cn } from '@/lib/utils'

export function ResultsAdmin() {
  const results = useQuery({ queryKey: ['results'], queryFn: api.results })

  if (results.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (results.error) {
    return <p className="text-error">{results.error.message}</p>
  }
  const { countedBallots, excludedBallots } = results.data

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-2">
        <span className="font-bold text-ink">{countedBallots}</span> bulletin(s)
        comptés, <span className="font-bold text-ink">{excludedBallots}</span>{' '}
        exclu(s).
      </p>
      <ol className="ruled border-b border-b-rule">
        {results.data.results.map((result, index) => (
          <li key={result.playerId}>
            <ResultCard result={result} position={index + 1} />
          </li>
        ))}
      </ol>
    </div>
  )
}

function ResultCard({
  result,
  position,
}: {
  result: Result
  position: number
}) {
  const inTop = position <= 20
  return (
    <div className={cn('flex items-center gap-4 py-3', !inTop && 'text-ink-3')}>
      <span
        className={cn(
          'flex size-12 shrink-0 items-center justify-center rounded-field font-display text-xl',
          position === 1 && 'bg-ink text-paper',
          position === 2 && 'outline-1 -outline-offset-1 outline-rule-2',
          position === 3 && 'bg-signal text-signal-ink',
        )}
      >
        {position}
      </span>
      <PlayerAvatar
        username={result.username}
        avatarUrl={result.avatarUrl}
        className="size-12 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <Link
          to={`/players/${result.playerId}`}
          className="block truncate text-lg font-bold underline-offset-4 hover:underline"
        >
          {result.username}
        </Link>
        <p className="truncate text-xs text-ink-3">
          {Object.entries(result.pointsBreakdown)
            .sort(([a], [b]) => Number(b) - Number(a))
            .map(([points, count]) => `${points}pts×${count}`)
            .join(', ')}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-display text-figure leading-none">{result.points}</p>
        <p className="mt-1 text-xs text-ink-3">
          {result.votes} vote{result.votes > 1 ? 's' : ''}
        </p>
      </div>
    </div>
  )
}
