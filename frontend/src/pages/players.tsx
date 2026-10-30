import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PlayerCard } from '@/components/player-card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'

export function PlayersPage() {
  const [votableOnly, setVotableOnly] = useState(false)
  const { data: players, isPending, error } = useQuery({
    queryKey: ['players'],
    queryFn: api.players,
  })

  const shown = (players ?? [])
    .filter((p) => !votableOnly || p.votable)
    // Players without pp go last.
    .sort((a, b) => (b.pp ?? -Infinity) - (a.pp ?? -Infinity))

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
      {players && shown.length === 0 && (
        <p className="py-8 text-ink-3">Aucun joueur ne correspond.</p>
      )}
    </div>
  )
}
