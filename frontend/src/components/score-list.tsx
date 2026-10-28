import { Link } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { Badge } from '@/components/ui/badge'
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
    return <p className="py-6 text-muted-foreground">{emptyLabel}</p>
  }

  return (
    <ol className="space-y-3">
      {scores.map((score, index) => (
        <li
          key={score.id}
          className="flex items-center gap-4 border-2 border-border bg-card p-3 shadow-sm"
        >
          {numbered && (
            <span className="w-8 shrink-0 text-center font-mono text-xl font-bold text-muted-foreground">
              {index + 1}
            </span>
          )}
          {score.beatmap.coverUrl && (
            <img
              src={score.beatmap.coverUrl}
              alt=""
              className="hidden size-14 shrink-0 border-2 border-border object-cover sm:block"
            />
          )}
          <div className="min-w-0 flex-1">
            {'player' in score && (
              <Link
                to={`/players/${score.player.id}`}
                className="mb-1 flex w-fit items-center gap-2 text-sm font-bold hover:text-primary"
              >
                <PlayerAvatar
                  username={score.player.username}
                  avatarUrl={score.player.avatarUrl}
                  className="size-6 border"
                />
                <CountryFlag countryCode={score.player.countryCode} />
                {score.player.username}
              </Link>
            )}
            <a
              href={`https://osu.ppy.sh/b/${score.beatmap.id}`}
              target="_blank"
              rel="noreferrer"
              className="block truncate font-semibold hover:text-primary"
            >
              {score.beatmap.artist} – {score.beatmap.title}
            </a>
            <p className="truncate text-sm text-muted-foreground">
              [{score.beatmap.version}] · {score.beatmap.starRating.toFixed(2)}
              ★ · {formatDate(score.endedAt)}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {score.mods.map((mod) => (
                <Badge key={mod} variant="outline" className="font-mono">
                  {mod}
                </Badge>
              ))}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-lg font-bold text-primary">
              {score.pp === null ? '—' : `${formatNumber(score.pp)}pp`}
            </p>
            <p className="font-mono text-sm">
              {score.rank} · {formatAccuracy(score.accuracy)}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {formatNumber(score.maxCombo)}x
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
