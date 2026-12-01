import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { BadgeList } from '@/components/badges'
import { TournamentList } from '@/components/tournament-list'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import { ScoreList } from '@/components/score-list'
import { api, type PlayerScores as Scores } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import {
  formatNumber,
  formatPlace,
  formatRank,
  territoryName,
} from '@/lib/format'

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

  // Today against January 1st 2026.
  const evolution = [
    {
      label: 'Rang global',
      now: formatRank(p.globalRank),
      before: p.previous ? formatRank(p.previous.globalRank) : null,
      delta: <Delta value={rankGain(p.globalRank, p.previous?.globalRank)} />,
    },
    {
      label: 'Rang pays',
      now: formatRank(p.countryRank),
      before: p.previous ? formatRank(p.previous.countryRank) : null,
      delta: <Delta value={rankGain(p.countryRank, p.previous?.countryRank)} />,
    },
    {
      label: 'pp',
      now: formatNumber(p.pp),
      before: p.previous?.pp != null ? formatNumber(p.previous.pp) : null,
      delta: <Delta value={ppGain(p)} suffix="pp" />,
    },
  ]

  const territory = territoryName(p.countryCode)

  return (
    <div className="space-y-14">
      <div className="space-y-8">
        <div className="flex flex-wrap items-center gap-6">
          <PlayerAvatar
            username={p.username}
            avatarUrl={p.avatarUrl}
            className="size-24"
          />
          <div className="min-w-0 space-y-3">
            <h1 className="text-page">{p.username}</h1>
            {/* Outside mainland France: where from (overseas, Belgium...). */}
            {territory && (
              <p className="flex items-center gap-2 text-ink-2">
                <CountryFlag countryCode={p.countryCode} />({territory})
              </p>
            )}
            <a
              href={`https://osu.ppy.sh/users/${p.id}`}
              target="_blank"
              rel="noreferrer"
              className="link-spot inline-block font-medium"
            >
              Profil osu!
            </a>
          </div>
        </div>
      </div>

      {!p.votable && (
        <div
          role="alert"
          className="alert alert-error alert-soft flex flex-col items-start gap-1"
        >
          <p className="font-bold">Ce joueur ne peut pas recevoir de vote</p>
          <div>{p.ineligibilityReasons.join(', ')}</div>
        </div>
      )}

      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <section className="space-y-4" aria-labelledby="evolution-title">
          <h2 id="evolution-title" className="text-2xl">
            Depuis le 1er janvier 2026
          </h2>
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-rule-2 text-sm text-ink-3">
                <th scope="col" className="py-2 pr-4 font-normal">
                  <span className="sr-only">Stat</span>
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">
                  Aujourd’hui
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-normal">
                  1er janvier 2026
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Évolution
                </th>
              </tr>
            </thead>
            <tbody>
              {evolution.map((row) => (
                <tr key={row.label} className="border-b border-rule">
                  <th
                    scope="row"
                    className="py-4 pr-4 text-left font-normal text-ink-2"
                  >
                    {row.label}
                  </th>
                  <td className="py-4 pr-4 text-right text-xl font-semibold">
                    {row.now}
                  </td>
                  <td className="py-4 pr-4 text-right text-ink-2">
                    {row.before ?? 'pas classé'}
                  </td>
                  <td className="py-4 text-right [&>span]:text-base">
                    {row.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="season-title" className="space-y-4">
          <h2 id="season-title" className="text-2xl">
            Infos
          </h2>
          <dl className="border-t border-rule-2">
            <div className="flex items-baseline justify-between gap-4 border-b border-rule py-4">
              <dt className="text-ink-2">Plays en 2026</dt>
              <dd className="text-xl font-semibold">
                {formatNumber(p.yearPlayCount)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-rule py-4">
              <dt className="text-ink-2">Vote</dt>
              <dd
                className={
                  p.votable ? 'font-semibold' : 'font-semibold text-signal-text'
                }
              >
                {p.votable ? 'Éligible' : 'Non éligible'}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-rule py-4">
              <dt className="text-ink-2">Top 20 2025</dt>
              <dd className="font-semibold">
                {p.previousTopRank !== null
                  ? formatPlace(p.previousTopRank)
                  : 'Absent'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="space-y-4" aria-labelledby="tournaments-title">
        <h2 id="tournaments-title" className="text-2xl">
          Tournois 2026
        </h2>
        <TournamentList tournaments={p.tournaments} worldCups={p.worldCups} />
        {p.badges.length > 0 && (
          <div className="space-y-3 pt-4">
            <h3 className="text-lg">Badges obtenus en 2026</h3>
            <BadgeList badges={p.badges} />
          </div>
        )}
      </section>

      {/* daisyUI radio tabs: each tab's panel follows its input. */}
      <div role="tablist" className="tabs tabs-border">
        <input
          type="radio"
          name="score-tabs"
          role="tab"
          className="tab"
          aria-label={`Plays épinglées (${scores.data?.pinned.length ?? '…'})`}
          defaultChecked
        />
        <div role="tabpanel" className="tab-content pt-6">
          <PlayerScores
            scores={scores}
            pick="pinned"
            emptyLabel="Aucune play épinglée réalisée en 2026."
          />
        </div>
        <input
          type="radio"
          name="score-tabs"
          role="tab"
          className="tab"
          aria-label={`Top pp 2026 (${scores.data?.best.length ?? '…'})`}
        />
        <div role="tabpanel" className="tab-content pt-6">
          <PlayerScores
            scores={scores}
            pick="best"
            emptyLabel="Aucune top play réalisée en 2026."
          />
        </div>
      </div>
    </div>
  )
}

// One tab of plays: loading, the error, or the list.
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
