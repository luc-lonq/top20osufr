import { StarIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import type { Score, TopScore } from '@/lib/api'
import { formatAccuracy, formatDate, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

// osu! grades: the label shown and its colour. X is SS, and the H variants
// are the silver grades set with HD or FL (shown SSH and SH).
const RANKS: Record<string, { label: string; className: string }> = {
  XH: { label: 'SSH', className: 'text-rank-silver' },
  X: { label: 'SS', className: 'text-rank-gold' },
  SH: { label: 'SH', className: 'text-rank-silver' },
  S: { label: 'S', className: 'text-rank-gold' },
  A: { label: 'A', className: 'text-rank-a' },
  B: { label: 'B', className: 'text-rank-b' },
  C: { label: 'C', className: 'text-rank-c' },
  D: { label: 'D', className: 'text-rank-d' },
  F: { label: 'F', className: 'text-rank-d' },
}

export function ScoreList({
  scores,
  emptyLabel,
  start,
}: {
  // Scores with a player show who set them (the all-players ranking).
  scores: (Score | TopScore)[]
  emptyLabel: string
  // Numbers the rows from this position.
  start?: number
}) {
  if (scores.length === 0) {
    return <p className="py-6 text-ink-3">{emptyLabel}</p>
  }

  return (
    <ol className="space-y-2 text-base">
      {scores.map((score, index) => (
        <ScoreRow
          key={score.id}
          score={score}
          position={start === undefined ? undefined : start + index}
        />
      ))}
    </ol>
  )
}

function ScoreRow({
  score,
  position,
}: {
  score: Score | TopScore
  position?: number
}) {
  const rank = RANKS[score.rank] ?? { label: score.rank, className: '' }
  return (
    // Always dark, so the banner behind it is darkened, not washed out on
    // the light theme.
    <li
      data-theme="dark"
      className="relative isolate overflow-hidden rounded-box bg-paper-2 text-ink"
    >
      {/* The map's banner behind the whole row. */}
      {score.beatmap.backgroundUrl && (
        <img
          src={score.beatmap.backgroundUrl}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-10 size-full object-cover opacity-35"
        />
      )}

      {/* Phones: map and pp side by side, the hit counts as one line. */}
      <div
        className={cn(
          'grid items-start gap-x-3 px-2 py-3 md:items-center md:gap-x-6 md:px-4 md:py-2.5',
          position === undefined
            ? 'grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_7rem]'
            : 'grid-cols-[1.5rem_minmax(0,1fr)_auto] md:grid-cols-[2.25rem_minmax(0,1fr)_auto_7rem]',
        )}
      >
        {position !== undefined && (
          <span className="font-display text-base leading-snug md:text-xl md:leading-none">
            {position}
          </span>
        )}

        <div className="min-w-0 space-y-0.5">
          {'player' in score && (
            <Link
              to={`/players/${score.player.id}`}
              className="mb-0.5 flex w-fit max-w-full items-center gap-2 text-sm font-bold underline-offset-4 hover:underline"
            >
              <PlayerAvatar
                username={score.player.username}
                avatarUrl={score.player.avatarUrl}
                className="size-5 md:size-6"
              />
              <CountryFlag countryCode={score.player.countryCode} />
              {score.player.username}
            </Link>
          )}
          {/* Title and artist on one line, to keep the row thin. */}
          <p className="truncate">
            <a
              href={`https://osu.ppy.sh/b/${score.beatmap.id}`}
              target="_blank"
              rel="noreferrer"
              className="font-bold underline-offset-4 hover:underline"
            >
              {score.beatmap.title}
            </a>
            <span className="text-sm text-ink-2">
              {' '}
              · {score.beatmap.artist}
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2 md:gap-x-3 md:text-sm">
            <span className="max-w-full truncate">
              [{score.beatmap.version}]
            </span>
            <span className="flex items-center gap-0.5 font-semibold text-ink">
              {score.beatmap.starRating.toFixed(2)}
              <StarIcon
                weight="fill"
                className="size-3.5"
                aria-label="étoiles"
              />
            </span>
            <span>{formatDate(score.endedAt)}</span>
            {score.mods.map((mod) => (
              <span
                key={mod}
                className="rounded-full border border-ink-3 px-1.5 text-[0.6875rem] font-bold text-ink md:px-2 md:text-xs"
              >
                {mod}
              </span>
            ))}
          </p>
          <p className="pt-1 text-xs text-ink-2 md:hidden">
            <span className="font-semibold text-ink">
              {formatNumber(score.maxCombo)}x
            </span>
            {score.mapMaxCombo !== null &&
              ` / ${formatNumber(score.mapMaxCombo)}x`}
            {' · '}
            {formatNumber(score.count300)} / {formatNumber(score.count100)} /{' '}
            {formatNumber(score.count50)} /{' '}
            <span
              className={cn(
                score.countMiss > 0 && 'font-semibold text-signal-text',
              )}
            >
              {formatNumber(score.countMiss)} miss
            </span>
          </p>
        </div>

        <dl className="hidden grid-cols-[8rem_repeat(4,2.75rem)] gap-x-3 text-sm md:grid">
          <div>
            <dt className="text-xs text-ink-3">Combo</dt>
            <dd className="font-semibold whitespace-nowrap">
              {formatNumber(score.maxCombo)}x
              {score.mapMaxCombo !== null && (
                <span className="font-normal text-ink-2">
                  {' '}
                  / {formatNumber(score.mapMaxCombo)}x
                </span>
              )}
            </dd>
          </div>
          <Judgement label="300" value={score.count300} />
          <Judgement label="100" value={score.count100} />
          <Judgement label="50" value={score.count50} />
          <Judgement
            label="Miss"
            value={score.countMiss}
            className={score.countMiss > 0 ? 'text-signal-text' : undefined}
          />
        </dl>

        <div className="text-right">
          {score.pp === null ? (
            <p className="text-sm text-ink-3">Pas ranked</p>
          ) : (
            <p className="text-lg leading-tight font-semibold whitespace-nowrap md:text-2xl md:leading-none">
              {formatNumber(score.pp)}
              <span className="ml-1 text-xs font-medium text-ink-2 md:text-sm">
                pp
              </span>
            </p>
          )}
          <p className="mt-1 text-xs font-medium whitespace-nowrap md:mt-2 md:text-sm">
            <span className={cn('font-bold', rank.className)}>
              {rank.label}
            </span>{' '}
            - {formatAccuracy(score.accuracy)}
          </p>
        </div>
      </div>
    </li>
  )
}

function Judgement({
  label,
  value,
  className,
}: {
  label: string
  value: number
  className?: string
}) {
  return (
    <div>
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className={cn('font-semibold', className)}>{formatNumber(value)}</dd>
    </div>
  )
}
