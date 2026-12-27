import { StarIcon } from '@phosphor-icons/react'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { ScrollingLine } from '@/components/scrolling-line'
import type { Score, TopScore } from '@/lib/api'
import { formatAccuracy, formatDate, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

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

const MOD_COLORS: Record<string, string> = {
  EZ: 'bg-[oklch(80%_0.11_145)]',
  NF: 'bg-[oklch(78%_0.08_240)]',
  HT: 'bg-[oklch(78%_0.03_260)]',
  DC: 'bg-[oklch(78%_0.03_260)]',
  HD: 'bg-[oklch(84%_0.11_90)]',
  HR: 'bg-[oklch(72%_0.12_25)]',
  DT: 'bg-[oklch(73%_0.1_285)]',
  NC: 'bg-[oklch(73%_0.1_285)]',
  FL: 'bg-[oklch(92%_0.01_260)]',
  SD: 'bg-[oklch(76%_0.11_55)]',
  PF: 'bg-[oklch(76%_0.11_55)]',
  CL: 'bg-[oklch(74%_0.13_335)]',
}

export function ScoreList({
  scores,
  emptyLabel,
  start,
}: {
  scores: (Score | TopScore)[]
  emptyLabel: string
  start?: number
}) {
  if (scores.length === 0) {
    return <p className="py-6 text-ink-2">{emptyLabel}</p>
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
    <li
      data-theme="dark"
      className="group relative isolate overflow-hidden rounded-box bg-paper-2 text-ink"
    >
      {score.beatmap.backgroundUrl && (
        <img
          src={score.beatmap.backgroundUrl}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 size-full object-cover opacity-60 group-hover:opacity-80 group-has-[a:focus-visible]:opacity-80 motion-safe:transition-opacity"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-paper-2/85 via-paper-2/62 to-paper-2/72" />

      <div
        className={cn(
          'relative px-3 py-3 text-shadow-[0_1px_3px_rgb(0_0_0/0.8)] md:grid md:items-center md:gap-x-6 md:px-4 md:py-2.5',
          position === undefined
            ? 'md:grid-cols-[minmax(0,1fr)_auto_7rem]'
            : 'md:grid-cols-[3rem_minmax(0,1fr)_auto_7rem]',
        )}
      >
        {position !== undefined && (
          <span className="text-base leading-5 font-bold max-md:absolute max-md:top-3 max-md:left-3 md:text-xl md:leading-none">
            #{position}
          </span>
        )}

        <div className="min-w-0 space-y-0.5">
          {'player' in score && (
            <p
              className={cn(
                'mb-0.5 flex w-fit max-w-full items-center gap-2 text-sm font-bold max-md:mb-1.5',
                position !== undefined && 'max-md:ml-10 max-md:max-w-[calc(100%-2.5rem)]',
              )}
            >
              <PlayerAvatar
                username={score.player.username}
                avatarUrl={score.player.avatarUrl}
                className="size-5 md:size-6"
              />
              <CountryFlag countryCode={score.player.countryCode} />
              {score.player.username}
            </p>
          )}
          <p>
            <ScrollingLine>
              <span className="font-bold">{score.beatmap.title}</span>
              <span className="ml-2 text-sm text-ink-2">
                {score.beatmap.artist}
              </span>
            </ScrollingLine>
          </p>
          <p
            className={cn(
              'flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2 md:gap-x-3 md:text-sm',
              score.mods.length <= 4 && 'lg:flex-nowrap lg:whitespace-nowrap',
            )}
          >
            <span
              className="max-w-full min-w-0"
              title={score.beatmap.version}
            >
              <ScrollingLine>[{score.beatmap.version}]</ScrollingLine>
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
            <span className="flex items-center gap-1 max-md:min-h-[1.125rem] max-md:basis-full max-md:pr-24">
              {score.mods.map((mod) => (
                <span
                  key={mod}
                  className={cn(
                    'rounded-full border px-1.5 text-[0.6875rem] font-bold text-shadow-none md:px-2 md:text-xs',
                    MOD_COLORS[mod]
                      ? `border-transparent text-[oklch(18%_0.03_265)] ${MOD_COLORS[mod]}`
                      : 'border-ink-3 text-ink',
                  )}
                >
                  {mod}
                </span>
              ))}
            </span>
          </p>
          <p className="flex flex-wrap gap-x-3 pt-1 pr-24 text-xs text-ink-2 md:hidden">
            <span>
              <span className="font-semibold text-ink">
                {formatNumber(score.maxCombo)}x
              </span>
              {score.mapMaxCombo !== null &&
                ` / ${formatNumber(score.mapMaxCombo)}x`}
            </span>
            <span>
              {formatNumber(score.count300)} / {formatNumber(score.count100)} /{' '}
              {formatNumber(score.count50)}
            </span>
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
            <dt className="text-xs text-ink-2">Combo</dt>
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

        <div className="text-right max-md:absolute max-md:right-3 max-md:bottom-3">
          {score.pp === null ? (
            <p className="text-sm text-ink-2">Pas ranked</p>
          ) : (
            <p className="text-lg leading-tight font-semibold whitespace-nowrap md:text-2xl md:leading-none">
              {formatNumber(score.pp)}
              <span className="ml-1 text-xs font-medium text-ink-2 md:text-sm">
                pp
              </span>
            </p>
          )}
          <p className="mt-1 text-xs font-medium whitespace-nowrap md:mt-2 md:text-sm">
            <span className="sr-only">Grade </span>
            <span className={cn('mr-2 font-bold', rank.className)}>
              {rank.label}
            </span>
            {formatAccuracy(score.accuracy)}
          </p>
        </div>
      </div>

      <a
        href={`https://osu.ppy.sh/scores/${score.id}`}
        target="_blank"
        rel="noreferrer"
        title={`${score.beatmap.title} [${score.beatmap.version}], ${score.beatmap.artist}`}
        className="absolute inset-0 z-10 rounded-box -outline-offset-2"
      >
        <span className="sr-only">
          {'player' in score && `${score.player.username}, `}
          {score.beatmap.title} [{score.beatmap.version}] : voir le score sur
          osu! (nouvel onglet)
        </span>
      </a>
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
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className={cn('font-semibold', className)}>{formatNumber(value)}</dd>
    </div>
  )
}
