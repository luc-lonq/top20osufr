import { StarIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import type { Score, TopScore } from '@/lib/api'
import { formatAccuracy, formatDate, formatNumber } from '@/lib/format'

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
        <li key={score.id} className="flex items-center gap-4 py-4">
          {numbered && (
            <span className="w-10 shrink-0 font-display text-xl leading-none">
              {index + 1}
            </span>
          )}
          {score.beatmap.coverUrl && (
            <img
              src={score.beatmap.coverUrl}
              alt=""
              width={64}
              height={64}
              className="hidden size-16 shrink-0 object-cover outline-1 -outline-offset-1 outline-rule-2 sm:block"
            />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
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
            <p className="truncate text-sm text-ink-2">
              {score.beatmap.artist}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-3">
              <span>[{score.beatmap.version}]</span>
              <span className="flex items-center gap-0.5">
                {score.beatmap.starRating.toFixed(2)}
                <StarIcon weight="fill" className="size-3.5" aria-label="étoiles" />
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
          <div className="shrink-0 text-right">
            {score.pp === null ? (
              <p className="text-sm text-ink-3">Sans pp</p>
            ) : (
              <p className="font-display text-figure leading-none">
                {formatNumber(score.pp)}
                <span className="ml-1 font-sans text-sm font-bold">pp</span>
              </p>
            )}
            <p className="mt-1.5 text-sm font-bold">
              {score.rank}, {formatAccuracy(score.accuracy)}
            </p>
            <p className="text-xs text-ink-3">
              {formatNumber(score.maxCombo)}x
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
