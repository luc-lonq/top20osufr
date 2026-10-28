import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import { ScoreList } from '@/components/score-list'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import { formatNumber, formatPlace, formatRank } from '@/lib/format'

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
    return <Skeleton className="h-40 w-full" />
  }
  if (player.error) {
    return <p className="text-destructive">{player.error.message}</p>
  }
  const p = player.data

  const stats = [
    {
      label: 'Rang global',
      value: formatRank(p.globalRank),
      before: p.previous && formatRank(p.previous.globalRank),
      delta: rankGain(p.globalRank, p.previous?.globalRank),
    },
    {
      label: 'Rang pays',
      value: formatRank(p.countryRank),
      before: p.previous && formatRank(p.previous.countryRank),
      delta: rankGain(p.countryRank, p.previous?.countryRank),
    },
    {
      label: 'pp',
      value: formatNumber(p.pp),
      before: p.previous?.pp != null && formatNumber(p.previous.pp),
      delta: ppGain(p),
      suffix: 'pp',
    },
    {
      label: 'Playcount 2026',
      value: formatNumber(p.yearPlayCount),
    },
  ]

  return (
    <div className="space-y-12">
      <div className="space-y-8">
        <Link
          to="/players"
          className="text-sm font-medium text-ink-3 hover:text-ink"
        >
          Tous les joueurs
        </Link>

        <div className="flex flex-wrap items-center gap-6">
          <PlayerAvatar
            username={p.username}
            avatarUrl={p.avatarUrl}
            className="size-24"
          />
          <div className="min-w-0 space-y-3">
            <h1 className="text-page">{p.username}</h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span className="flex items-center gap-2">
                <CountryFlag countryCode={p.countryCode} />
                {p.countryCode}
              </span>
              {p.votable ? (
                <span className="font-bold">Éligible au vote</span>
              ) : (
                <span className="font-bold text-signal-text">Non éligible</span>
              )}
              {p.previousTopRank !== null && (
                <span>{formatPlace(p.previousTopRank)} du top 20 2025</span>
              )}
              <a
                href={`https://osu.ppy.sh/users/${p.id}`}
                target="_blank"
                rel="noreferrer"
                className="link-spot font-bold"
              >
                Profil osu!
              </a>
            </div>
          </div>
        </div>
      </div>

      {!p.votable && (
        <Alert variant="destructive">
          <AlertTitle>Ce joueur ne peut pas recevoir de vote</AlertTitle>
          <AlertDescription>
            {p.ineligibilityReasons.join(', ')}
          </AlertDescription>
        </Alert>
      )}

      <dl className="grid border-t border-rule-2 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="space-y-1 border-b border-rule py-4 sm:pr-6 lg:border-b-0 lg:border-l lg:px-6 lg:first:border-l-0 lg:first:pl-0"
          >
            <dt className="text-sm text-ink-3">{stat.label}</dt>
            <dd className="font-display text-figure leading-tight">
              {stat.value}
            </dd>
            {'delta' in stat && (
              <dd className="flex flex-wrap items-baseline gap-x-2">
                <Delta value={stat.delta ?? null} suffix={stat.suffix} />
                {stat.before && (
                  <span className="text-xs text-ink-3">
                    {stat.before} au 1er janv.
                  </span>
                )}
              </dd>
            )}
          </div>
        ))}
      </dl>

      <Tabs defaultValue="pinned">
        <TabsList>
          <TabsTrigger value="pinned">
            Plays épinglées ({scores.data?.pinned.length ?? '…'})
          </TabsTrigger>
          <TabsTrigger value="best">
            Top pp 2026 ({scores.data?.best.length ?? '…'})
          </TabsTrigger>
        </TabsList>
        {scores.isPending && <Skeleton className="mt-6 h-60 w-full" />}
        {scores.error && (
          <p className="mt-6 text-destructive">{scores.error.message}</p>
        )}
        {scores.data && (
          <>
            <TabsContent value="pinned" className="mt-6">
              <ScoreList
                scores={scores.data.pinned}
                emptyLabel="Aucune play épinglée réalisée en 2026."
              />
            </TabsContent>
            <TabsContent value="best" className="mt-6">
              <ScoreList
                scores={scores.data.best}
                emptyLabel="Aucune top play réalisée en 2026."
              />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}
