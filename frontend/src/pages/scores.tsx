import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pagination } from '@/components/pagination'
import { ScoreList } from '@/components/score-list'
import { api, PAGE_SIZE } from '@/lib/api'

export function ScoresPage() {
  const [page, setPage] = useState(0)
  const { data, isPending, error } = useQuery({
    queryKey: ['scores', page],
    queryFn: () => api.topScores(page * PAGE_SIZE),
    // The page stays shown while the next one loads.
    placeholderData: keepPreviousData,
  })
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-page">Top plays 2026</h1>
        {pagination}
      </div>

      {error && <p className="text-error">{error.message}</p>}
      {isPending && (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-24 w-full" />
          ))}
        </div>
      )}
      {data && (
        <ScoreList
          scores={data.items}
          start={page * PAGE_SIZE + 1}
          emptyLabel="Aucune play trouvée."
        />
      )}
      {pagination}
    </div>
  )
}
