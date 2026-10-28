import { Link } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { Player } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import { formatNumber, formatPlace, formatRank } from '@/lib/format'
import { cn } from '@/lib/utils'

// One entry of the results sheet: a rule, the position as a wide figure,
// then the figures as ruled rows.
export function PlayerCard({
  player,
  position,
}: {
  player: Player
  // Position in the list, set as the entry's big figure.
  position?: number
}) {
  const rows = [
    {
      label: 'Rang global',
      value: formatRank(player.globalRank),
      delta: (
        <Delta
          value={rankGain(player.globalRank, player.previous?.globalRank)}
        />
      ),
    },
    {
      label: 'pp',
      value: formatNumber(player.pp),
      delta: <Delta value={ppGain(player)} suffix="pp" />,
    },
    {
      label: 'Plays en 2026',
      value: formatNumber(player.yearPlayCount),
      delta: null,
    },
  ]

  return (
    <article
      className={cn(
        'group relative flex flex-col border-t border-rule-2',
        !player.votable && 'text-ink-3',
      )}
    >
      <div className="flex items-start gap-3 py-4">
        {position !== undefined && (
          <span className="w-12 shrink-0 font-display text-[2rem] leading-none">
            {position}
          </span>
        )}
        <PlayerAvatar
          username={player.username}
          avatarUrl={player.avatarUrl}
          className="size-11 shrink-0"
        />
        <div className="min-w-0 flex-1">
          {/* The link covers the whole entry. */}
          <Link
            to={`/players/${player.id}`}
            className="block truncate text-lg leading-tight font-bold underline-offset-4 group-hover:underline after:absolute after:inset-0"
          >
            {player.username}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
            <CountryFlag countryCode={player.countryCode} />
            <span className="font-bold">
              {formatRank(player.countryRank)}
            </span>
            <span className="text-ink-3">{player.countryCode}</span>
            <Delta
              value={rankGain(player.countryRank, player.previous?.countryRank)}
            />
          </p>
          {player.previousTopRank !== null && (
            <p className="mt-1 text-xs text-ink-3">
              {formatPlace(player.previousTopRank)} du top 20 2025
            </p>
          )}
        </div>
      </div>

      <dl className="border-t border-rule">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-b border-rule py-2"
          >
            <dt className="text-sm text-ink-3">{row.label}</dt>
            <dd className="text-right text-base font-bold">
              {row.value}
            </dd>
            {row.delta && (
              <dd className="col-start-2 text-right">{row.delta}</dd>
            )}
          </div>
        ))}
      </dl>

      <div className="relative z-10 pt-2 text-sm">
        {player.votable ? (
          <span className="text-ink-3">Éligible</span>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="font-bold text-signal-text underline decoration-dotted underline-offset-4"
              >
                Non éligible
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {player.ineligibilityReasons.join(', ')}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </article>
  )
}
