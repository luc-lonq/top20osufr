import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { ScoreList } from '@/components/score-list'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'

const FIRST_BATCH = 50
const NEXT_BATCH = 10

export function ScoresPage() {
  const { data: scores, isPending, error } = useQuery({
    queryKey: ['scores'],
    queryFn: api.topScores,
  })
  const [shown, setShown] = useState(FIRST_BATCH)
  const sentinel = useRef<HTMLDivElement>(null)
  const hasMore = scores !== undefined && shown < scores.length

  // Reaching the bottom of the list shows the next plays.
  useEffect(() => {
    const element = sentinel.current
    if (!element || !hasMore) {
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        setShown((count) => count + NEXT_BATCH)
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [hasMore, shown])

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
          scores={scores.slice(0, shown)}
          numbered
          emptyLabel="Aucune play trouvée."
        />
      )}
      {hasMore && <div ref={sentinel} className="h-px" aria-hidden />}
    </div>
  )
}
