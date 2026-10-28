import { useQuery } from '@tanstack/react-query'
import { ScoreList } from '@/components/score-list'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'

export function ScoresPage() {
  const { data: scores, isPending, error } = useQuery({
    queryKey: ['scores'],
    queryFn: api.topScores,
  })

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
          <p className="text-sm text-ink-3">
            Récupération des plays de tous les joueurs, ça peut prendre
            quelques secondes…
          </p>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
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
    </div>
  )
}
