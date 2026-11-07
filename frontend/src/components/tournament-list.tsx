import { Link } from 'react-router'
import type { PlayerTournament } from '@/lib/api'
import { formatPlace } from '@/lib/format'

// "1er", "5e à 6e", or out in the qualifiers.
function placementLabel(placement: PlayerTournament['placement']): string {
  if (!placement) {
    return 'Éliminé en qualifications'
  }
  const [from, to] = placement
  return from === to
    ? formatPlace(from)
    : `${formatPlace(from)}-${formatPlace(to)}`
}

// A player's French tournaments of the year, one row each.
export function TournamentList({
  tournaments,
}: {
  tournaments: PlayerTournament[]
}) {
  if (tournaments.length === 0) {
    return (
      <p className="text-ink-3">
        Aucun tournoi français enregistré pour ce joueur.
      </p>
    )
  }
  return (
    <ul className="ruled border-b border-b-rule">
      {tournaments.map((tournament) => {
        const podium =
          tournament.placement !== null && tournament.placement[0] <= 3
        return (
          <li
            key={tournament.slug}
            className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <div className="min-w-0">
              <Link
                to={`/tournaments?t=${tournament.slug}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {tournament.name}
              </Link>
            </div>
            <div className="sm:text-right">
              <p
                className={
                  podium ? 'text-lg font-semibold' : 'text-lg font-medium'
                }
              >
                {placementLabel(tournament.placement)}
                <span className="ml-1.5 text-sm font-normal text-ink-3">
                  sur {tournament.participants}
                </span>
              </p>
              {tournament.seed !== null && (
                <p className="text-sm text-ink-2">
                  Seed {tournament.seed} en qualifications
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
