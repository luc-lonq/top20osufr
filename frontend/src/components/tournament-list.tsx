import { Link } from 'react-router'
import type { Player, PlayerTournament } from '@/lib/api'
import { formatPlacement } from '@/lib/format'

const WORLD_CUPS_SLUG = 'equipes-de-france'

function placementLabel(placement: PlayerTournament['placement']): string {
  return placement ? formatPlacement(placement) : 'Éliminé en qualifications'
}

export function TournamentList({
  tournaments,
  worldCups = [],
}: {
  tournaments: PlayerTournament[]
  worldCups?: Player['worldCups']
}) {
  if (tournaments.length === 0 && worldCups.length === 0) {
    return (
      <p className="text-ink-3">
        Aucun tournoi
      </p>
    )
  }
  return (
    <ul className="ruled border-b border-b-rule">
      {worldCups.map((cup) => (
        <li
          key={cup.slug}
          className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          <div className="min-w-0">
            <Link
              to={`/tournaments?t=${WORLD_CUPS_SLUG}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {cup.name}
            </Link>
            <p className="text-sm text-ink-2">Équipe de France</p>
          </div>
          <p className="text-base font-medium sm:text-right">
            {formatPlacement(cup.placement)}
          </p>
        </li>
      ))}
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
                  podium ? 'font-semibold' : 'font-medium'
                }
              >
                {placementLabel(tournament.placement)}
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
