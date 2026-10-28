import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PlayerCard } from '@/components/player-card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'

export function PlayersPage() {
  const [search, setSearch] = useState('')
  const [votableOnly, setVotableOnly] = useState(false)
  const { data: players, isPending, error } = useQuery({
    queryKey: ['players'],
    queryFn: api.players,
  })

  const shown = (players ?? [])
    .filter((p) => !votableOnly || p.votable)
    .filter((p) => p.username.toLowerCase().includes(search.toLowerCase()))
    // Players without pp go last.
    .sort((a, b) => (b.pp ?? -Infinity) - (a.pp ?? -Infinity))

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-page">Joueurs</h1>
        <p className="text-ink-2">
          Les candidats de 2026 et leur évolution depuis le 1er janvier.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Input
          className="max-w-xs"
          aria-label="Rechercher un joueur"
          placeholder="Rechercher un joueur…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label className="flex items-center gap-2 text-sm font-medium">
          <Switch checked={votableOnly} onCheckedChange={setVotableOnly} />
          Éligibles seulement
        </label>
      </div>

      {error && <p className="text-destructive">{error.message}</p>}

      <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
