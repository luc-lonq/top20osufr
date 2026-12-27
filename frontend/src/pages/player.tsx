import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { BadgeList } from '@/components/badges'
import { TournamentList } from '@/components/tournament-list'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import { ScoreList } from '@/components/score-list'
import { ScrollingToggle } from '@/components/scrolling-toggle'
import { TopRank } from '@/components/top-rank'
import { api, type PlayerScores as Scores } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import {
  formatNumber,
  formatRank,
  territoryName,
} from '@/lib/format'
import { playerBadges } from '@/lib/manual-badges'
import { cn } from '@/lib/utils'

export function PlayerPage() {
  const id = Number(useParams().id)
  const player = useQuery({
    queryKey: ['players', id],
    queryFn: () => api.player(id),
  })
  const scores = useQuery({
    queryKey: ['players', id, 'scores'],
    queryFn: () => api.playerScores(id),
  })

  if (player.isPending) {
    return <div className="skeleton h-40 w-full" />
  }
  if (player.error) {
    return <p className="text-error">{player.error.message}</p>
  }
  const p = player.data
  const territory = territoryName(p.countryCode)

  const stats = [
    {
      label: 'pp',
      now: formatNumber(p.pp),
      before: p.previous?.pp != null ? formatNumber(p.previous.pp) : null,
      gain: ppGain(p),
      suffix: 'pp',
    },
    {
      label: 'Rang global',
      now: formatRank(p.globalRank),
      before: p.previous ? formatRank(p.previous.globalRank) : null,
      gain: rankGain(p.globalRank, p.previous?.globalRank),
    },
    {
      label: `Rang ${territory ?? 'France'}`,
      now: formatRank(p.countryRank),
      before: p.previous ? formatRank(p.previous.countryRank) : null,
      gain: rankGain(p.countryRank, p.previous?.countryRank),
    },
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header
        data-theme="dark"
        className="relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-box bg-paper-2 text-ink md:aspect-7/2"
      >
        {p.coverUrl && (
          <img
            src={p.coverUrl}
            alt=""
            className="absolute inset-0 -z-20 size-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-paper-2 via-paper-2/70 to-transparent" />
        <div className="flex flex-wrap items-center gap-4 p-5">
          <PlayerAvatar
            username={p.username}
            avatarUrl={p.avatarUrl}
            className="size-20"
          />
          <div className="min-w-0 space-y-1">
            <h1 className="text-page">{p.username}</h1>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <CountryFlag countryCode={p.countryCode} />
              <a
                href={`https://osu.ppy.sh/users/${p.id}`}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                Profil osu!
              </a>
              <span
                className={
                  p.votable ? 'text-ink-2' : 'font-bold text-signal-text'
                }
              >
                {p.votable ? 'Éligible au vote' : 'Non éligible au vote'}
              </span>
            </p>
            {!p.votable && (
              <p className="text-sm text-ink-2">
                {p.ineligibilityReasons.join(', ')}
              </p>
            )}
          </div>
        </div>
      </header>

      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="sr-only">
          Statistiques depuis le 1er janvier 2026
        </h2>
        <dl className="well grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4 md:grid-cols-5">
          {stats.map((stat) => (
            <Stat key={stat.label} label={stat.label}>
              <dd className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-2xl font-bold">{stat.now}</span>
                {stat.gain !== null && (
                  <Delta value={stat.gain} suffix={stat.suffix} />
                )}
              </dd>
              <dd className="text-xs text-ink-3">
                {stat.before
                  ? `${stat.before} au 1er janvier`
                  : 'Pas classé au 1er janvier'}
              </dd>
            </Stat>
          ))}
          <Stat label="Playcount">
            <dd className="text-2xl font-bold">
              {formatNumber(p.yearPlayCount)}
            </dd>
          </Stat>
          <Stat label="Classement 2025">
            <dd className="text-2xl font-bold">
              {p.previousTopRank !== null ? (
                <TopRank rank={p.previousTopRank} />
              ) : (
                'Absent'
              )}
            </dd>
          </Stat>
        </dl>
      </section>

      <section className="space-y-3" aria-labelledby="tournaments-title">
        <h2 id="tournaments-title" className="text-xl">
          Tournois 2026
        </h2>
        <TournamentList tournaments={p.tournaments} worldCups={p.worldCups} />
        {playerBadges(p).length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-lg">Badges obtenus en 2026</h3>
            <BadgeList badges={playerBadges(p)} />
          </div>
        )}
      </section>

      <ScoreTabs scores={scores} />
    </div>
  )
}

const SCORE_TABS = [
  {
    key: 'pinned',
    label: 'Plays épinglés',
    emptyLabel: 'Aucun play épinglé réalisé en 2026',
  },
  {
    key: 'best',
    label: 'Top pp 2026',
    emptyLabel: 'Aucun top play réalisé en 2026',
  },
] as const

function ScoreTabs({ scores }: { scores: UseQueryResult<Scores> }) {
  const [selected, setSelected] = useState<keyof Scores>('pinned')
  const current = SCORE_TABS.find((tab) => tab.key === selected)!

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return
    }
    event.preventDefault()
    const next = selected === 'pinned' ? 'best' : 'pinned'
    setSelected(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div
          role="tablist"
          aria-label="Plays du joueur"
          className="tabs tabs-border"
          onKeyDown={onKeyDown}
        >
          {SCORE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`tab-${tab.key}`}
              aria-selected={tab.key === selected}
              aria-controls="score-panel"
              tabIndex={tab.key === selected ? 0 : -1}
              className={cn('tab', tab.key === selected ? 'tab-active' : 'text-ink-2!')}
              onClick={() => setSelected(tab.key)}
            >
              {tab.label} ({scores.data?.[tab.key].length ?? '…'})
            </button>
          ))}
        </div>
        <ScrollingToggle />
      </div>
      <div role="tabpanel" id="score-panel" aria-labelledby={`tab-${selected}`}>
        <PlayerScores
          scores={scores}
          pick={selected}
          emptyLabel={current.emptyLabel}
        />
      </div>
    </div>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-2">{label}</dt>
      {children}
    </div>
  )
}

function PlayerScores({
  scores,
  pick,
  emptyLabel,
}: {
  scores: UseQueryResult<Scores>
  pick: keyof Scores
  emptyLabel: string
}) {
  if (scores.error) {
    return <p className="text-error">{scores.error.message}</p>
  }
  if (!scores.data) {
    return <div className="skeleton h-60 w-full" />
  }
  return <ScoreList scores={scores.data[pick]} emptyLabel={emptyLabel} />
}
