import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { DotsSixVerticalIcon, XIcon } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useSession } from '@/hooks/use-session'
import {
  api,
  LOGIN_URL,
  type Ballot,
  type BallotEntry,
  type Player,
  type PointTier,
} from '@/lib/api'
import { formatDate, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

// Player ids placed in each tier, keyed by tier points.
type Placements = Record<number, number[]>

const POOL_ID = 'pool'
const tierDropId = (points: number) => `tier:${points}`

// Where a dragged player comes from: the pool or a tier (its points).
interface DragData {
  playerId: number
  from: number | typeof POOL_ID
}

// Pointer position first (precise with big drop zones), falls back to
// rectangle overlap for keyboard dragging.
const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

export function VotePage() {
  const session = useSession()
  const user = session.data

  if (session.isPending) {
    return <Skeleton className="h-60 w-full" />
  }
  if (!user) {
    return (
      <Card className="mx-auto max-w-lg border-2 shadow-md">
        <CardHeader>
          <CardTitle className="uppercase">Connexion requise</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>Connecte-toi avec ton compte osu! pour voter.</p>
          <Button asChild>
            <a href={LOGIN_URL}>Connexion osu!</a>
          </Button>
        </CardContent>
      </Card>
    )
  }
  if (!user.canVote) {
    return (
      <Alert variant="destructive" className="mx-auto max-w-lg border-2">
        <AlertTitle>Tu ne peux pas voter</AlertTitle>
        <AlertDescription>{user.voteBlockers.join(' ')}</AlertDescription>
      </Alert>
    )
  }
  return <BallotForm />
}

function BallotForm() {
  const tiers = useQuery({ queryKey: ['tiers'], queryFn: api.tiers })
  const players = useQuery({ queryKey: ['players'], queryFn: api.players })
  const ballot = useQuery({ queryKey: ['my-ballot'], queryFn: api.myBallot })

  const error = tiers.error ?? players.error ?? ballot.error
  if (error) {
    return <p className="text-destructive">{error.message}</p>
  }
  if (!tiers.data || !players.data || ballot.data === undefined) {
    return <Skeleton className="h-96 w-full" />
  }
  return (
    <BallotEditor
      tiers={tiers.data}
      players={players.data.filter((player) => player.votable)}
      existing={ballot.data}
    />
  )
}

function BallotEditor({
  tiers,
  players,
  existing,
}: {
  tiers: PointTier[]
  players: Player[]
  existing: Ballot | null
}) {
  const queryClient = useQueryClient()
  const [placements, setPlacements] = useState<Placements>(() =>
    initialPlacements(tiers, existing),
  )
  const [search, setSearch] = useState('')
  const [dragged, setDragged] = useState<Player | null>(null)

  const sensors = useSensors(
    // A small distance keeps plain clicks working on draggable cards.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 6 },
    }),
    useSensor(KeyboardSensor),
  )

  const playersById = new Map(players.map((p) => [p.id, p]))
  const placedIds = new Set(Object.values(placements).flat())
  const pool = players.filter(
    (p) =>
      !placedIds.has(p.id) &&
      p.username.toLowerCase().includes(search.toLowerCase()),
  )
  const entries: BallotEntry[] = tiers.flatMap((tier) =>
    placements[tier.points].map((playerId) => ({
      playerId,
      points: tier.points,
    })),
  )
  const emptyTiers = tiers.filter((t) => placements[t.points].length === 0)

  const submit = useMutation({
    mutationFn: () => api.submitBallot(entries),
    onSuccess: (saved) => {
      queryClient.setQueryData(['my-ballot'], saved)
      toast.success('Ton vote a bien été enregistré !')
    },
    onError: (error) => toast.error(error.message),
  })

  function move(playerId: number, to: number | typeof POOL_ID) {
    setPlacements((current) => {
      const next: Placements = {}
      for (const tier of tiers) {
        next[tier.points] = current[tier.points].filter((id) => id !== playerId)
      }
      if (to !== POOL_ID) {
        next[to] = [...next[to], playerId]
      }
      return next
    })
  }

  function isFull(points: number) {
    const tier = tiers.find((t) => t.points === points)
    return !tier || placements[points].length >= tier.slots
  }

  // Tap / click on a pool player: highest tier with a free slot.
  function addToFirstFreeTier(playerId: number) {
    const tier = tiers.find((t) => !isFull(t.points))
    if (!tier) {
      toast.error('Tous les paliers sont complets.')
      return
    }
    move(playerId, tier.points)
  }

  function onDragStart(event: DragStartEvent) {
    const data = event.active.data.current as DragData
    setDragged(playersById.get(data.playerId) ?? null)
  }

  function onDragEnd(event: DragEndEvent) {
    setDragged(null)
    const data = event.active.data.current as DragData
    const overId = event.over?.id
    if (!overId) {
      return
    }
    if (overId === POOL_ID) {
      move(data.playerId, POOL_ID)
      return
    }
    const points = Number(String(overId).slice('tier:'.length))
    if (points === data.from) {
      return
    }
    if (!isFull(points)) {
      move(data.playerId, points)
      return
    }
    if (data.from === POOL_ID) {
      toast.error(`Le palier ${points} pts est complet.`)
      return
    }
    // Full tier, dragged from another tier: swap with its last player.
    const from = data.from
    setPlacements((current) => {
      const target = current[points]
      const swapped = target[target.length - 1]
      return {
        ...current,
        [points]: [...target.slice(0, -1), data.playerId],
        [from]: current[from].map((id) =>
          id === data.playerId ? swapped : id,
        ),
      }
    })
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragged(null)}
    >
      <div className="space-y-6 pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black uppercase">Ton vote</h1>
            <p className="text-muted-foreground">
              Glisse les joueurs dans les paliers de points. Entre 9 et 20
              joueurs, au moins un par palier.
            </p>
          </div>
          {existing && (
            <Badge variant="outline" className="font-mono">
              Vote enregistré le {formatDate(existing.updatedAt)}
            </Badge>
          )}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {tiers.map((tier) => (
              <TierZone
                key={tier.points}
                tier={tier}
                players={placements[tier.points]
                  .map((id) => playersById.get(id))
                  .filter((p): p is Player => p !== undefined)}
                onRemove={(playerId) => move(playerId, POOL_ID)}
              />
            ))}
          </div>

          <DropZone
            id={POOL_ID}
            className="order-first space-y-3 border-2 border-border bg-card p-3 shadow-md lg:sticky lg:top-4 lg:order-none"
            activeClassName="bg-secondary/10"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="font-black uppercase">Joueurs</h2>
              <span className="text-xs text-muted-foreground">
                {pool.length} disponibles
              </span>
            </div>
            <Input
              className="border-2"
              placeholder="Rechercher…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <ul className="max-h-[50svh] space-y-1.5 overflow-y-auto pr-1 lg:max-h-[calc(100svh-12rem)]">
              {pool.map((player) => (
                <li key={player.id}>
                  <DraggablePlayer player={player} from={POOL_ID}>
                    <PlayerChip
                      player={player}
                      onClick={() => addToFirstFreeTier(player.id)}
                    />
                  </DraggablePlayer>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Astuce : un clic ajoute le joueur au premier palier libre. Glisse
              un joueur ici pour le retirer.
            </p>
          </DropZone>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-border bg-card">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm">
              <span className="font-bold">{entries.length}</span>/20 joueurs
              {emptyTiers.length > 0 && (
                <span className="text-secondary">
                  {' '}
                  · paliers vides :{' '}
                  {emptyTiers.map((tier) => tier.points).join(', ')} pts
                </span>
              )}
            </p>
            <Button
              size="lg"
              className="shadow-md"
              disabled={emptyTiers.length > 0 || submit.isPending}
              onClick={() => submit.mutate()}
            >
              {existing ? 'Mettre à jour mon vote' : 'Envoyer mon vote'}
            </Button>
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {dragged && <PlayerChip player={dragged} lifted />}
      </DragOverlay>
    </DndContext>
  )
}

function TierZone({
  tier,
  players,
  onRemove,
}: {
  tier: PointTier
  players: Player[]
  onRemove: (playerId: number) => void
}) {
  const full = players.length >= tier.slots
  return (
    <DropZone
      id={tierDropId(tier.points)}
      className="flex flex-col border-2 border-border bg-card shadow-md"
      activeClassName={full ? 'bg-secondary/10' : 'bg-primary/10'}
    >
      <div className="flex items-center justify-between border-b-2 border-border px-3 py-2">
        <span className="font-mono text-2xl font-bold text-primary">
          {tier.points}
          <span className="text-sm"> pts</span>
        </span>
        <Badge variant={players.length > 0 ? 'default' : 'destructive'}>
          {players.length}/{tier.slots}
        </Badge>
      </div>
      <div className="flex-1 space-y-1.5 p-2">
        {players.map((player) => (
          <DraggablePlayer key={player.id} player={player} from={tier.points}>
            <PlayerChip player={player} onRemove={() => onRemove(player.id)} />
          </DraggablePlayer>
        ))}
        {Array.from({ length: tier.slots - players.length }, (_, i) => (
          <div
            key={i}
            className="flex h-12 items-center justify-center border-2 border-dashed border-border/30 text-xs text-muted-foreground"
          >
            Dépose un joueur
          </div>
        ))}
      </div>
    </DropZone>
  )
}

function DropZone({
  id,
  className,
  activeClassName,
  children,
}: {
  id: string
  className?: string
  activeClassName?: string
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      className={cn('transition-colors', className, isOver && activeClassName)}
    >
      {children}
    </div>
  )
}

function DraggablePlayer({
  player,
  from,
  children,
}: {
  player: Player
  from: DragData['from']
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `player:${player.id}`,
    data: { playerId: player.id, from } satisfies DragData,
  })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={cn('touch-none', isDragging && 'opacity-30')}
    >
      {children}
    </div>
  )
}

function PlayerChip({
  player,
  lifted,
  onClick,
  onRemove,
}: {
  player: Player
  // Rendered in the drag overlay, under the pointer.
  lifted?: boolean
  onClick?: () => void
  onRemove?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'flex h-12 cursor-grab items-center gap-2 border-2 border-border bg-background px-2 select-none',
        lifted && 'cursor-grabbing bg-card shadow-lg -rotate-1',
        onClick && 'hover:bg-accent',
      )}
    >
      <DotsSixVerticalIcon className="shrink-0 text-muted-foreground" />
      <PlayerAvatar
        username={player.username}
        avatarUrl={player.avatarUrl}
        className="size-8 shrink-0 border"
      />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-bold">{player.username}</p>
        <p className="truncate font-mono text-[11px] text-muted-foreground">
          <CountryFlag countryCode={player.countryCode} /> {formatNumber(player.pp)}pp
        </p>
      </div>
      {onRemove && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Retirer ${player.username}`}
          // Keep the click from starting a drag.
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onRemove}
        >
          <XIcon />
        </Button>
      )}
    </div>
  )
}

function initialPlacements(
  tiers: PointTier[],
  existing: Ballot | null,
): Placements {
  const placements: Placements = {}
  for (const tier of tiers) {
    placements[tier.points] = (existing?.entries ?? [])
      .filter((entry) => entry.points === tier.points)
      .map((entry) => entry.playerId)
      .slice(0, tier.slots)
  }
  return placements
}
