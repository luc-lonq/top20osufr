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
import { Button } from '@/components/ui/button'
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
      <section className="max-w-lg space-y-5 border-t border-rule-2 pt-6">
        <h1 className="text-page">Connexion requise</h1>
        <p className="text-ink-2">
          Connecte-toi avec ton compte osu! pour voter.
        </p>
        <Button asChild size="lg">
          <a href={LOGIN_URL}>Connexion osu!</a>
        </Button>
      </section>
    )
  }
  if (!user.canVote) {
    return (
      <Alert variant="destructive" className="max-w-lg">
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
  const totalSlots = tiers.reduce((sum, tier) => sum + tier.slots, 0)
  const missing = totalSlots - entries.length
  // First place (1-based) of each tier: tiers come from 10 points down.
  const firstPlaces = new Map<number, number>()
  tiers.reduce((place, tier) => {
    firstPlaces.set(tier.points, place)
    return place + tier.slots
  }, 1)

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
      toast.error('Toutes les places sont remplies.')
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
      <div className="space-y-8 pb-28">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="space-y-3">
            <h1 className="text-page">Ton vote</h1>
            <p className="text-ink-2">
              Glisse les joueurs sur les places, de 10 à 2 points. Les 20
              places doivent être remplies.
            </p>
          </div>
          {existing && (
            <p className="text-sm text-ink-3">
              Vote enregistré le{' '}
              <time dateTime={existing.updatedAt} className="font-bold text-ink">
                {formatDate(existing.updatedAt)}
              </time>
            </p>
          )}
        </div>

        <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="ruled border-b border-b-rule">
            {tiers.map((tier) => (
              <TierZone
                key={tier.points}
                tier={tier}
                firstPlace={firstPlaces.get(tier.points) ?? 1}
                players={placements[tier.points]
                  .map((id) => playersById.get(id))
                  .filter((p): p is Player => p !== undefined)}
                onRemove={(playerId) => move(playerId, POOL_ID)}
              />
            ))}
          </div>

          <DropZone
            id={POOL_ID}
            className="well order-first space-y-3 p-3 lg:sticky lg:top-24 lg:order-none"
            activeClassName="bg-paper-3"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl">Joueurs</h2>
              <span className="text-sm text-ink-3">
                {pool.length} disponibles
              </span>
            </div>
            <Input
              className="bg-paper"
              aria-label="Rechercher un joueur"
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
            <p className="text-sm text-ink-2">
              Astuce : un clic place le joueur à la première place libre. Glisse
              un joueur ici pour le retirer.
            </p>
          </DropZone>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-[200] border-t border-rule-2 bg-paper">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
            <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
              <span>
                <span className="font-display text-xl">
                  {entries.length}
                </span>
                /{totalSlots} joueurs
              </span>
              {missing > 0 && (
                <span className="font-bold text-signal-text">
                  {missing} place{missing > 1 ? 's' : ''} à remplir
                </span>
              )}
            </p>
            <Button
              size="lg"
              disabled={missing > 0 || submit.isPending}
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
  firstPlace,
  players,
  onRemove,
}: {
  tier: PointTier
  // Place number of the tier's first slot.
  firstPlace: number
  players: Player[]
  onRemove: (playerId: number) => void
}) {
  const full = players.length >= tier.slots
  return (
    <DropZone
      id={tierDropId(tier.points)}
      className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-4 py-3 sm:grid-cols-[6rem_minmax(0,1fr)]"
      activeClassName={full ? 'bg-paper-3' : 'bg-paper-2'}
    >
      <p className="pt-2 font-display text-figure leading-none">
        {tier.points}
        <span className="ml-1 font-sans text-sm font-bold">pts</span>
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {players.map((player, index) => (
          <DraggablePlayer key={player.id} player={player} from={tier.points}>
            <PlayerChip
              player={player}
              place={firstPlace + index}
              onRemove={() => onRemove(player.id)}
            />
          </DraggablePlayer>
        ))}
        {Array.from({ length: tier.slots - players.length }, (_, i) => (
          <div
            key={i}
            className="flex h-12 items-center gap-3 px-2 text-sm text-ink-3 outline-1 -outline-offset-1 outline-ink-3 outline-dashed"
          >
            <PlaceNumber place={firstPlace + players.length + i} />
            Dépose un joueur
          </div>
        ))}
      </div>
    </DropZone>
  )
}

function PlaceNumber({ place }: { place: number }) {
  return (
    <span className="w-7 shrink-0 text-center font-display text-lg leading-none text-ink-3">
      {place}
      <span className="sr-only">{place === 1 ? 're' : 'e'} place</span>
    </span>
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
  place,
  lifted,
  onClick,
  onRemove,
}: {
  player: Player
  // Place on the ballot, once the player is placed.
  place?: number
  // Rendered in the drag overlay, under the pointer.
  lifted?: boolean
  onClick?: () => void
  onRemove?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'flex h-12 cursor-grab items-center gap-2 border border-rule-2 bg-paper px-2 transition-colors select-none',
        lifted &&
          'cursor-grabbing shadow-[0_8px_20px_var(--color-shadow)] motion-safe:-rotate-1',
        onClick && 'hover:bg-paper-3',
      )}
    >
      {place !== undefined && <PlaceNumber place={place} />}
      <DotsSixVerticalIcon className="shrink-0 text-ink-3" />
      <PlayerAvatar
        username={player.username}
        avatarUrl={player.avatarUrl}
        className="size-8 shrink-0"
      />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-bold">{player.username}</p>
        <p className="flex items-center gap-1.5 truncate text-xs text-ink-3">
          <CountryFlag countryCode={player.countryCode} />
          {formatNumber(player.pp)}pp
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
