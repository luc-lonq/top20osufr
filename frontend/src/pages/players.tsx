import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PlayerCard } from '@/components/player-card'
import { SearchField } from '@/components/search-field'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useLoadMore } from '@/hooks/use-load-more'
import { api, nextPageOffset } from '@/lib/api'

export function PlayersPage() {
  const [votableOnly, setVotableOnly] = useState(false)
  const [search, setSearch] = useState('')
  const query = useDebouncedValue(search.trim())
  // By pp, 50 at a time: the next page loads near the end of the list.
  const {
    data,
    isPending,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ['players', 'page', votableOnly, query],
    queryFn: ({ pageParam }) =>
      api.players(pageParam, { votableOnly, search: query || undefined }),
    // The last results stay shown while the next search loads.
    placeholderData: keepPreviousData,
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
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <SearchField
          value={search}
          onChange={setSearch}
          label="Chercher un joueur"
          placeholder="Chercher un joueur"
        />
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            role="switch"
            className="toggle toggle-sm toggle-primary"
            checked={votableOnly}
            onChange={(event) => setVotableOnly(event.target.checked)}
          />
          Éligibles seulement
        </label>
      </div>

      {error && <p className="text-error">{error.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {isPending &&
          Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton h-60 w-full" />
          ))}
        {shown.map((player, index) => (
          <PlayerCard
            key={player.id}
            player={player}
            position={player.position ?? index + 1}
          />
        ))}
      </div>
      {isFetchingNextPage && <div className="skeleton h-60 w-full" />}
      <div ref={sentinel} className="h-px" aria-hidden />
      {data && shown.length === 0 && (
        <p className="py-8 text-ink-3">Aucun joueur ne correspond.</p>
      )}
    </div>
  )
}
