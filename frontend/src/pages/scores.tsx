import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pagination } from '@/components/pagination'
import { ScoreList } from '@/components/score-list'
import { ScrollingToggle } from '@/components/scrolling-toggle'
import { api, PAGE_SIZE } from '@/lib/api'

export function ScoresPage() {
  const [page, setPage] = useState(0)
  const { data, isPending, error } = useQuery({
    queryKey: ['scores', page],
    queryFn: () => api.topScores(page * PAGE_SIZE),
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
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-page max-md:sr-only">Scores</h1>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 max-md:w-full max-md:gap-x-2">
          <ScrollingToggle />
          <div className="ml-auto max-md:[&_nav]:gap-0">{pagination}</div>
        </div>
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
          emptyLabel="Aucun play pour le moment."
        />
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
