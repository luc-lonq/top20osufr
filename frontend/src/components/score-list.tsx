import { Badge } from '@/components/ui/badge'
import type { Score } from '@/lib/api'
import { formatAccuracy, formatDate, formatNumber } from '@/lib/format'

export function ScoreList({
  scores,
  emptyLabel,
}: {
  scores: Score[]
  emptyLabel: string
}) {
  if (scores.length === 0) {
    return <p className="py-6 text-muted-foreground">{emptyLabel}</p>
  }

  return (
    <ul className="space-y-3">
      {scores.map((score) => (
        <li
          key={score.id}
          className="flex items-center gap-4 border-2 border-border bg-card p-3 shadow-sm"
        >
          {score.beatmap.coverUrl && (
            <img
              src={score.beatmap.coverUrl}
              alt=""
              className="hidden size-14 shrink-0 border-2 border-border object-cover sm:block"
            />
          )}
          <div className="min-w-0 flex-1">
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
    </ul>
  )
}
