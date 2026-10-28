import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import { ScoreList } from '@/components/score-list'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import { formatNumber, formatRank } from '@/lib/format'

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
    <div className="space-y-8">
      <Link to="/players" className="text-sm font-semibold hover:underline">
        ← Tous les joueurs
      </Link>

      <div className="flex flex-wrap items-center gap-6">
        <PlayerAvatar
          username={p.username}
          avatarUrl={p.avatarUrl}
          className="size-24 shadow-md"
        />
        <div className="space-y-2">
          <h1 className="text-4xl font-black">
            <CountryFlag countryCode={p.countryCode} /> {p.username}
          </h1>
          <div className="flex flex-wrap gap-2">
            {p.votable ? (
              <Badge>Éligible au vote</Badge>
            ) : (
              <Badge variant="destructive">Non éligible</Badge>
            )}
            <a
              href={`https://osu.ppy.sh/users/${p.id}`}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold underline-offset-4 hover:underline"
            >
              Profil osu! ↗
            </a>
          </div>
        </div>
      </div>

      {!p.votable && (
        <Alert variant="destructive" className="border-2">
          <AlertTitle>Ce joueur ne peut pas recevoir de vote</AlertTitle>
          <AlertDescription>
            {p.ineligibilityReasons.join(' · ')}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="border-2 shadow-md">
            <CardContent className="space-y-1">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                {stat.label}
              </p>
              <p className="font-mono text-xl font-bold">{stat.value}</p>
              {'delta' in stat && (
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <Delta value={stat.delta ?? null} suffix={stat.suffix} />
                  {stat.before && (
                    <span className="text-xs text-muted-foreground">
                      {stat.before} au 1er janv.
                    </span>
                  )}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="pinned">
        <TabsList>
          <TabsTrigger value="pinned">
            Plays épinglées ({scores.data?.pinned.length ?? '…'})
          </TabsTrigger>
          <TabsTrigger value="best">
            Top pp 2026 ({scores.data?.best.length ?? '…'})
          </TabsTrigger>
        </TabsList>
        {scores.isPending && <Skeleton className="mt-4 h-60 w-full" />}
        {scores.error && (
          <p className="mt-4 text-destructive">{scores.error.message}</p>
        )}
        {scores.data && (
          <>
            <TabsContent value="pinned" className="mt-4">
              <ScoreList
                scores={scores.data.pinned}
                emptyLabel="Aucune play épinglée réalisée en 2026."
              />
            </TabsContent>
            <TabsContent value="best" className="mt-4">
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
