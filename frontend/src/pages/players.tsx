import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pagination } from '@/components/pagination'
import { PlayerCard } from '@/components/player-card'
import { SearchField } from '@/components/search-field'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { api, PAGE_SIZE } from '@/lib/api'

export function PlayersPage() {
  const [votableOnly, setVotableOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const query = useDebouncedValue(search.trim())
  // By pp.
  const { data, isPending, error } = useQuery({
    queryKey: ['players', 'page', votableOnly, query, page],
    queryFn: () =>
      api.players(page * PAGE_SIZE, {
        votableOnly,
        search: query || undefined,
      }),
    // The last results stay shown while the next ones load.
    placeholderData: keepPreviousData,
  })
  const shown = data?.items ?? []
  const pagination = data && (
    <Pagination
      page={page}
      total={data.total}
      onChange={(next) => {
        setPage(next)
        window.scrollTo({ top: 0 })
      }}
    />
  )

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-page">Joueurs</h1>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPage(0)
          }}
          label="Chercher un joueur"
          placeholder="Chercher un joueur"
        />
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            role="switch"
            className="toggle toggle-sm toggle-primary"
            checked={votableOnly}
            onChange={(event) => {
              setVotableOnly(event.target.checked)
              setPage(0)
            }}
          />
          Éligibles seulement
        </label>
        <div className="ml-auto">{pagination}</div>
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
            position={player.position ?? page * PAGE_SIZE + index + 1}
          />
        ))}
      </div>
      {data && shown.length === 0 && (
        <p className="py-8 text-ink-3">Aucun joueur ne correspond.</p>
      )}
      {pagination}
    </div>
  )
}
