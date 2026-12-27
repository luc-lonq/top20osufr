import { Link } from 'react-router'
import { BadgeStrip } from '@/components/badges'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import { ScrollingLine } from '@/components/scrolling-line'
import type { Player } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import { formatNumber, formatRank, territoryName } from '@/lib/format'
import { playerBadges } from '@/lib/manual-badges'
import { cn } from '@/lib/utils'

export function PlayerCard({
  player,
  position,
}: {
  player: Player
  position: number
}) {
  const territory = territoryName(player.countryCode)
  const badges = playerBadges(player)
  const stats = [
    {
      label: 'pp',
      value: formatNumber(player.pp),
      gain: ppGain(player),
    },
    {
      label: 'Playcount',
      value: formatNumber(player.yearPlayCount),
      gain: null,
    },
    {
      prefix: 'Rang ',
      label: player.countryCode.toUpperCase(),
      spoken: territory ?? 'France',
      value: formatRank(player.countryRank),
      gain: rankGain(player.countryRank, player.previous?.countryRank),
    },
    {
      prefix: 'Rang ',
      label: 'global',
      value: formatRank(player.globalRank),
      gain: rankGain(player.globalRank, player.previous?.globalRank),
    },
  ]

  return (
    <article
      className={cn(
        'group relative h-full rounded-2xl bg-rule-2 p-1 shadow-md sm:p-1.5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1',
        !player.votable && 'bg-rule',
      )}
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-[0.7rem] bg-paper-2">
        <div
          className={cn(
            'flex items-center gap-1.5 px-2 py-2 sm:gap-2 sm:px-2.5',
            !player.votable && 'opacity-62',
          )}
        >
          <CountryFlag countryCode={player.countryCode} />
          <h2
            id={`player-${player.id}`}
            className="min-w-0 flex-1 text-sm leading-tight font-medium sm:text-[0.9375rem]"
          >
            <ScrollingLine>{player.username}</ScrollingLine>
          </h2>
          <p className="text-base leading-tight font-bold sm:text-lg">
            <span className="sr-only">Position </span>#{position}
          </p>
        </div>

        <div
          data-theme="dark"
          className={cn(
            'relative isolate mx-1.5 flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg bg-paper text-ink ring-1 ring-rule-2 sm:mx-2',
            !player.votable && 'opacity-25 grayscale',
          )}
        >
          {player.coverUrl && (
            <img
              src={player.coverUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 -z-10 size-full scale-110 object-cover opacity-60 blur-[6px]"
            />
          )}
          <PlayerAvatar
            username={player.username}
            avatarUrl={player.avatarUrl}
            className="size-16 rounded-xl shadow-lg sm:size-24"
          />
          {badges.length > 0 && (
            <span className="absolute right-1.5 bottom-1.5 max-sm:pointer-events-none max-sm:right-1 max-sm:bottom-1 max-sm:[&_img]:h-5 max-sm:[&_ul]:flex-nowrap max-sm:[&_ul]:gap-1">
              <BadgeStrip badges={badges} />
            </span>
          )}
        </div>

        <dl
          className={cn(
            'grid grid-cols-2 gap-x-2 gap-y-1 px-2 py-2 sm:gap-x-3 sm:px-2.5',
            !player.votable && 'opacity-62',
          )}
        >
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0">
              <dt
                className={cn(
                  'truncate text-[0.6875rem] sm:text-xs',
                  player.votable ? 'text-ink-2' : 'text-ink',
                )}
              >
                {stat.prefix && (
                  <span className={cn(!stat.spoken && 'max-sm:sr-only')}>
                    {stat.prefix}
                  </span>
                )}
                {stat.spoken ? (
                  <>
                    <span aria-hidden>{stat.label}</span>
                    <span className="sr-only">{stat.spoken}</span>
                  </>
                ) : (
                  <span className={cn(stat.prefix && 'max-sm:capitalize')}>
                    {stat.label}
                  </span>
                )}
              </dt>
              <dd className="text-sm leading-snug font-bold sm:text-base">
                {stat.value}
              </dd>
              <dd className="min-h-4 leading-4">
                {stat.gain !== null && (
                  <Delta value={stat.gain} className="text-[0.6875rem]" />
                )}
              </dd>
            </div>
          ))}
        </dl>

        {player.votable ? (
          <p className="sr-only">Éligible</p>
        ) : (
          <p className="border-t border-rule px-2 py-1.5 text-xs text-ink-2 sm:px-2.5">
            <span className="font-bold text-signal-text">Non éligible</span>
            <span className="block">
              {player.ineligibilityReasons.join(', ')}
            </span>
          </p>
        )}

        {player.previousTopRank !== null && (
          <div
            className={cn('mt-auto pt-1', !player.votable && 'opacity-62')}
          >
            <p className="mx-1.5 mb-1.5 flex items-center justify-between gap-2 rounded bg-paper-3 px-2 py-1 text-xs sm:mx-2 sm:mb-2">
              <span className={player.votable ? 'text-ink-2' : 'text-ink'}>
                Top 2025
              </span>
              <span className="font-bold">#{player.previousTopRank}</span>
            </p>
          </div>
        )}

        <Link
          to={`/players/${player.id}`}
          aria-labelledby={`player-${player.id}`}
          title={player.username}
          className="absolute inset-0 z-10 rounded-[0.7rem] -outline-offset-2"
        />

        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-115 from-transparent from-35% via-white/10 to-transparent to-65% bg-size-[250%_100%] bg-position-[100%_0] opacity-0 motion-safe:transition-[background-position,opacity] motion-safe:duration-700 motion-safe:group-hover:bg-position-[0%_0] motion-safe:group-hover:opacity-100"
        />
      </div>
    </article>
  )
}
