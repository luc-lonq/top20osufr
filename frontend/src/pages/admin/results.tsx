import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { api } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

const TOP_SIZE = 20

export function ResultsAdmin() {
  const results = useQuery({ queryKey: ['results'], queryFn: api.results })

  if (results.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (results.error) {
    return <p className="text-error">{results.error.message}</p>
  }
  const { countedBallots, excludedBallots, incompleteBallots } = results.data
  // Only full ballots count, so every tier appears in at least one breakdown.
  const tiers = [
    ...new Set(
      results.data.results.flatMap((result) =>
        Object.keys(result.pointsBreakdown).map(Number),
      ),
    ),
  ].sort((a, b) => b - a)

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        <span className="font-bold text-ink">{countedBallots}</span> bulletin(s)
        comptés, <span className="font-bold text-ink">{excludedBallots}</span>{' '}
        exclu(s),{' '}
        <span className="font-bold text-ink">{incompleteBallots}</span>{' '}
        incomplet(s) non compté(s). Les colonnes de points indiquent le nombre
        de bulletins.
      </p>
      <div
        role="region"
        aria-label="Résultats du vote"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="table table-sm">
          <thead>
            <tr className="text-ink-2">
              <th scope="col" className="w-16 text-right">
                Place
              </th>
              <th scope="col">Joueur</th>
              {tiers.map((points) => (
                <th
                  key={points}
                  scope="col"
                  className="text-right whitespace-nowrap"
                >
                  {points} {points > 1 ? 'pts' : 'pt'}
                </th>
              ))}
              <th scope="col" className="text-right">
                Votes
              </th>
              <th scope="col" className="text-right">
                Points
              </th>
            </tr>
          </thead>
          <tbody>
            {results.data.results.map((result, index) => (
              <tr
                key={result.playerId}
                className={cn(
                  'hover:bg-paper-2',
                  index >= TOP_SIZE && 'text-ink-3',
                  index === TOP_SIZE && 'border-t-2 border-t-signal',
                )}
              >
                <td className="text-right font-display text-lg">
                  #{index + 1}
                </td>
                <th scope="row" className="font-bold">
                  <Link
                    to={`/players/${result.playerId}`}
                    className="flex items-center gap-2 whitespace-nowrap underline-offset-4 hover:underline"
                  >
                    <PlayerAvatar
                      username={result.username}
                      avatarUrl={result.avatarUrl}
                      className="size-8"
                    />
                    {result.username}
                  </Link>
                </th>
                {tiers.map((points) => (
                  <td key={points} className="text-right">
                    {result.pointsBreakdown[points] ?? ''}
                  </td>
                ))}
                <td className="text-right">{formatNumber(result.votes)}</td>
                <td className="text-right font-display text-xl">
                  {formatNumber(result.points)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
