import { CheckIcon } from '@phosphor-icons/react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pagination } from '@/components/pagination'
import { PlayerCard } from '@/components/player-card'
import { ScrollingToggle } from '@/components/scrolling-toggle'
import { SearchField } from '@/components/search-field'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { PAGE_SIZE } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { fetchPlayersPage } from '@/lib/players-page'

export function PlayersPage() {
  const [votableOnly, setVotableOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const query = useDebouncedValue(search.trim())
  const { data, isPending, error } = useQuery({
    queryKey: ['players', 'page', votableOnly, query, page],
    queryFn: () => fetchPlayersPage(page, votableOnly, query),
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
    <div className="space-y-5">
      <h1 className="text-page max-md:sr-only">Joueurs</h1>
      <p role="status" className="sr-only">
        {data &&
          `${formatNumber(data.total)} joueur${data.total > 1 ? 's' : ''}`}
      </p>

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
        <div className="grid w-full grid-cols-2 gap-2 md:contents">
          <label className="puce flex items-center gap-2 text-sm font-medium">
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
            <CheckIcon aria-hidden weight="bold" className="puce-coche" />
            Éligibles seulement
          </label>
          <ScrollingToggle />
        </div>
        <div className="w-full md:ml-auto md:w-auto">{pagination}</div>
      </div>

      {error && <p className="text-error">{error.message}</p>}
      {isPending && <div className="skeleton h-96 w-full" />}
      {shown.length > 0 && (
        <ol
          aria-label="Liste des joueurs"
          className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] sm:gap-3"
        >
          {shown.map((player, index) => (
            <li key={player.id}>
              <PlayerCard
                player={player}
                position={player.position ?? page * PAGE_SIZE + index + 1}
              />
            </li>
          ))}
        </ol>
      )}
      {data && shown.length === 0 && (
        <p className="py-8 text-ink-3">
          Aucun joueur ne correspond. Essaie un autre pseudo ou retire le
          filtre.
        </p>
      )}
      {data && (
        <Pagination
          label="Pages, bas de liste"
          page={page}
          total={data.total}
          onChange={(next) => {
            setPage(next)
            window.scrollTo({ top: 0 })
          }}
        />
      )}
    </div>
  )
}
