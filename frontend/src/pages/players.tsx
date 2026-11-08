import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PlayerCard } from '@/components/player-card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useLoadMore } from '@/hooks/use-load-more'
import { api, nextPageOffset } from '@/lib/api'

export function PlayersPage() {
  const [votableOnly, setVotableOnly] = useState(false)
  // By pp, 50 at a time: the next page loads near the end of the list.
  const { data, isPending, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: ['players', 'page', votableOnly],
      queryFn: ({ pageParam }) => api.players(pageParam, { votableOnly }),
      initialPageParam: 0,
      getNextPageParam: nextPageOffset,
    })
  const shown = data?.pages.flatMap((page) => page.items) ?? []
  const sentinel = useLoadMore(
    fetchNextPage,
    hasNextPage && !isFetchingNextPage,
  )

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-page">Joueurs</h1>
        <p className="text-ink-2">
          Le ranking français et évolution depuis le 1er janvier 2026.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <Switch checked={votableOnly} onCheckedChange={setVotableOnly} />
          Éligibles seulement
        </label>
      </div>

      {error && <p className="text-destructive">{error.message}</p>}

      <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {isPending &&
          Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-60 w-full" />
          ))}
        {shown.map((player, index) => (
          <PlayerCard key={player.id} player={player} position={index + 1} />
        ))}
      </div>
      {isFetchingNextPage && <Skeleton className="h-60 w-full" />}
      <div ref={sentinel} className="h-px" aria-hidden />
      {data && shown.length === 0 && (
        <p className="py-8 text-ink-3">Aucun joueur ne correspond.</p>
      )}
    </div>
  )
}
