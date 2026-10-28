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
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-black uppercase">Joueurs</h1>
        <p className="text-muted-foreground">
          Les candidats de 2026 et leur évolution depuis le 1er janvier.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          className="max-w-xs border-2"
          placeholder="Rechercher un joueur…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label className="flex items-center gap-2 text-sm font-semibold">
          <Switch checked={votableOnly} onCheckedChange={setVotableOnly} />
          Éligibles seulement
        </label>
      </div>

      {error && <p className="text-destructive">{error.message}</p>}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {isPending &&
          Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-56 w-full" />
          ))}
        {shown.map((player, index) => (
          <PlayerCard key={player.id} player={player} position={index + 1} />
        ))}
      </div>
      {players && shown.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">Aucun joueur.</p>
      )}
    </div>
  )
}
