import { Link } from 'react-router'
import { BadgeStrip } from '@/components/badges'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import type { Player } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import {
  formatNumber,
  formatPlace,
  formatRank,
  territoryName,
} from '@/lib/format'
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
      label: 'Rang pays',
      // The rank is in osu!'s country: outside France, say which one.
      value: (
        <>
          {formatRank(player.countryRank)}
          {territoryName(player.countryCode) && (
            <span className="ml-1 text-xs font-normal text-ink-2">
              ({territoryName(player.countryCode)})
            </span>
          )}
        </>
      ),
      delta: (
        <Delta
          value={rankGain(player.countryRank, player.previous?.countryRank)}
        />
      ),
    },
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
        'group relative flex flex-col overflow-hidden rounded-box bg-paper-2',
        !player.votable && 'text-ink-3',
      )}
    >
      {/* Always dark, so the banner behind it is darkened, not washed out
          on the light theme. */}
      <div
        data-theme="dark"
        className={cn(
          'relative isolate flex items-start gap-3 overflow-hidden bg-paper-2 px-4 py-4 text-ink sm:min-h-32 sm:px-5 sm:py-5',
          !player.votable && 'text-ink-3',
        )}
      >
        {/* The player's osu! banner, fading out towards the stats. */}
        {player.coverUrl && (
          <img
            src={player.coverUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover opacity-40 [mask-image:linear-gradient(to_bottom,black_0%,black_35%,transparent_100%)]"
          />
        )}
        {position !== undefined && (
          // Grows past 99 instead of running under the avatar.
          <span className="min-w-9 shrink-0 font-display text-2xl leading-none sm:min-w-12 sm:text-[2rem]">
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
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
            <CountryFlag countryCode={player.countryCode} />
            {player.countryCode}
          </p>
          {player.previousTopRank !== null && (
            <p className="mt-0.5 text-sm text-ink-2">
              {formatPlace(player.previousTopRank)} du top 20 2025
            </p>
          )}
          {player.badges.length > 0 && (
            <div className="mt-2">
              <BadgeStrip badges={player.badges} />
            </div>
          )}
        </div>
      </div>

      {/* Phones: a 2 by 2 grid; wider: one ruled row per figure. */}
      <dl className="grid grid-cols-2 border-t border-rule sm:block">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 border-b border-rule px-4 py-2 sm:grid-cols-[minmax(0,1fr)_auto_5rem] sm:gap-x-3 sm:px-5 sm:py-3"
          >
            <dt className="col-span-2 text-xs text-ink-3 sm:col-span-1 sm:text-sm sm:text-ink-2">
              {row.label}
            </dt>
            <dd className="font-semibold sm:text-right">{row.value}</dd>
            <dd className="sm:text-right [&>span]:text-xs sm:[&>span]:text-sm">
              {row.delta}
            </dd>
          </div>
        ))}
      </dl>

      <div className="relative z-10 px-4 py-3 text-xs sm:px-5 sm:py-4 sm:text-sm">
        {player.votable ? (
          <span className="text-ink-3">Éligible</span>
        ) : (
          // daisyUI tooltip: on hover, and on focus (a tap on phones).
          <span
            className="tooltip tooltip-right"
            data-tip={player.ineligibilityReasons.join(', ')}
          >
            <button
              type="button"
              className="font-bold text-signal-text underline decoration-dotted underline-offset-4"
            >
              Non éligible
            </button>
          </span>
        )}
      </div>
    </article>
  )
}
