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
  numbered = false,
}: {
  // Scores with a player show who set them (the all-players ranking).
  scores: (Score | TopScore)[]
  emptyLabel: string
  numbered?: boolean
}) {
  if (scores.length === 0) {
    return <p className="py-6 text-ink-3">{emptyLabel}</p>
  }

  return (
    <ol className="ruled border-b border-b-rule text-base">
      {scores.map((score, index) => (
        <ScoreRow
          key={score.id}
          score={score}
          position={numbered ? index + 1 : undefined}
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
    <li className="relative isolate overflow-hidden">
      {/* The map's banner behind the row, fading out to the right. */}
      {score.beatmap.backgroundUrl && (
        <img
          src={score.beatmap.backgroundUrl}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-10 size-full object-cover opacity-35 [mask-image:linear-gradient(to_right,black_0%,black_20%,transparent_75%)]"
        />
      )}

      <div
        className={cn(
          'grid items-center gap-x-6 gap-y-3 px-3 py-4',
          position === undefined
            ? 'md:grid-cols-[minmax(0,1fr)_auto_7rem]'
            : 'grid-cols-[2.25rem_minmax(0,1fr)] md:grid-cols-[2.25rem_minmax(0,1fr)_auto_7rem]',
        )}
      >
        {position !== undefined && (
          <span className="row-span-3 self-start font-display text-xl leading-none md:row-span-1 md:self-center">
            {position}
          </span>
        )}

        <div className="min-w-0 space-y-0.5">
          {'player' in score && (
            <Link
              to={`/players/${score.player.id}`}
              className="mb-1.5 flex w-fit items-center gap-2 text-sm font-bold underline-offset-4 hover:underline"
            >
              <PlayerAvatar
                username={score.player.username}
                avatarUrl={score.player.avatarUrl}
                className="size-6"
              />
              <CountryFlag countryCode={score.player.countryCode} />
              {score.player.username}
            </Link>
          )}
          <a
            href={`https://osu.ppy.sh/b/${score.beatmap.id}`}
            target="_blank"
            rel="noreferrer"
            className="block truncate font-bold underline-offset-4 hover:underline"
          >
            {score.beatmap.title}
          </a>
          <p className="truncate text-sm text-ink-2">{score.beatmap.artist}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm text-ink-2">
            <span>[{score.beatmap.version}]</span>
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
                className="rounded-full border border-ink-3 px-2 text-xs font-bold text-ink"
              >
                {mod}
              </span>
            ))}
          </p>
        </div>

        <dl className="grid grid-cols-[8rem_repeat(4,2.75rem)] gap-x-3 text-sm max-sm:grid-cols-[7rem_repeat(4,minmax(0,1fr))]">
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

        <div className="md:text-right">
          {score.pp === null ? (
            <p className="text-sm text-ink-3">Pas ranked</p>
          ) : (
            <p className="text-2xl leading-none font-semibold">
              {formatNumber(score.pp)}
              <span className="ml-1 text-sm font-medium text-ink-2">pp</span>
            </p>
          )}
          <p className="mt-2 text-sm font-medium">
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
