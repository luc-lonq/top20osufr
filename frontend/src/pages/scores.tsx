import { useInfiniteQuery } from '@tanstack/react-query'
import { ScoreList } from '@/components/score-list'
import { Skeleton } from '@/components/ui/skeleton'
import { useLoadMore } from '@/hooks/use-load-more'
import { api, nextPageOffset } from '@/lib/api'

export function ScoresPage() {
  // 50 plays at a time: the next ones load near the end of the list.
  const { data, isPending, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: ['scores'],
      queryFn: ({ pageParam }) => api.topScores(pageParam),
      initialPageParam: 0,
      getNextPageParam: nextPageOffset,
    })
  const scores = data?.pages.flatMap((page) => page.items)
  const sentinel = useLoadMore(
    fetchNextPage,
    hasNextPage && !isFetchingNextPage,
  )

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-page">Top plays 2026</h1>
        <p className="text-ink-2">
          Les plays qui rapportent le plus de pp, réalisées en 2026 par les
          candidats.
        </p>
      </div>

      {error && <p className="text-destructive">{error.message}</p>}
      {isPending && (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      )}
      {scores && (
        <ScoreList
          scores={scores}
          numbered
          emptyLabel="Aucune play trouvée."
        />
      )}
      {isFetchingNextPage && <Skeleton className="h-24 w-full" />}
      <div ref={sentinel} className="h-px" aria-hidden />
    </div>
  )
}
