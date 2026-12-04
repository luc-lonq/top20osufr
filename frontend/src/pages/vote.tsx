import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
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
import { DotsSixVerticalIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { PlayerAvatar } from '@/components/player-avatar'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useLoadMore } from '@/hooks/use-load-more'
import { useRefetchAt } from '@/hooks/use-refetch-at'
import { useSession } from '@/hooks/use-session'
import {
  api,
  LOGIN_URL,
  nextPageOffset,
  type Ballot,
  type BallotEntry,
  type Player,
  type PointTier,
} from '@/lib/api'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

// Player ids placed in each tier, keyed by tier points.
type Placements = Record<number, number[]>

const POOL_ID = 'pool'
const tierDropId = (points: number) => `tier:${points}`
const PLACED_PREFIX = 'placed:'
// Wait after the last move before saving, so a quick series of moves is
// saved once.
const SAVE_DELAY_MS = 600

// A ballot's placements, comparable whatever the order within a tier.
const ballotKey = (entries: BallotEntry[]) =>
  entries
    .map((entry) => `${entry.playerId}:${entry.points}`)
    .sort()
    .join(',')

// A placed player, as a drop target.
interface PlacedData {
  playerId: number
  points: number
}

// Where a dragged player comes from: the pool or a tier (its points).
interface DragData {
  playerId: number
  from: number | typeof POOL_ID
}

// Pointer position first (precise with big drop zones), falls back to
// rectangle overlap for keyboard dragging.
// A placed player under the pointer wins over the tier around it, so a
// drop on a player targets that player. The dragged player is ignored.
const collisionDetection: CollisionDetection = (args) => {
  const self = `${PLACED_PREFIX}${(args.active.data.current as DragData).playerId}`
  const pointer = pointerWithin(args).filter((hit) => hit.id !== self)
  const hits = pointer.length > 0 ? pointer : rectIntersection(args)
  const onPlayer = hits.filter((hit) =>
    String(hit.id).startsWith(PLACED_PREFIX),
  )
  return onPlayer.length > 0 ? onPlayer : hits.filter((hit) => hit.id !== self)
}

export function VotePage() {
  const session = useSession()
  const user = session.data
  const status = useQuery({
    queryKey: ['vote-status'],
    queryFn: api.voteStatus,
  })
  // Locks the ballot as soon as the vote closes at its date.
  useRefetchAt(status.data?.closeAt, ['vote-status'])

  if (session.isPending || status.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (!user) {
    return (
      <section className="max-w-lg space-y-5 border-t border-rule-2 pt-6">
        <h1 className="text-page">Connexion requise</h1>
        <p className="text-ink-2">
          Connecte-toi avec ton compte osu! pour voter.
        </p>
        <a className="btn btn-primary btn-lg" href={LOGIN_URL}>
          Connexion osu!
        </a>
      </section>
    )
  }
  if (!user.canVote) {
    return (
      <div
        role="alert"
        className="alert alert-error alert-soft flex max-w-lg flex-col items-start gap-1"
      >
        <p className="font-bold">Tu ne peux pas voter</p>
        <div>{user.voteBlockers.join(' ')}</div>
      </div>
    )
  }
  return <BallotForm closed={status.data?.open === false} />
}

// `closed`: the vote is not active, the ballot is shown read-only.
function BallotForm({ closed }: { closed: boolean }) {
  const tiers = useQuery({ queryKey: ['tiers'], queryFn: api.tiers })
  const ballot = useQuery({ queryKey: ['my-ballot'], queryFn: api.myBallot })
  // The ballot as the page opened with it: the editor's own saves must not
  // fetch its players again, which would remount the editor.
  const [opened, setOpened] = useState<Ballot | null | undefined>(undefined)
  if (opened === undefined && ballot.data !== undefined) {
    setOpened(ballot.data)
  }
  // The players of a saved ballot, to show them in their places.
  const placedIds = opened?.entries.map((entry) => entry.playerId) ?? []
  const placed = useQuery({
    queryKey: ['players', 'ids', placedIds],
    queryFn: () => api.players(0, { ids: placedIds }),
    enabled: placedIds.length > 0,
  })

  const error = tiers.error ?? ballot.error ?? placed.error
  if (error) {
    return <p className="text-error">{error.message}</p>
  }
  if (
    !tiers.data ||
    ballot.data === undefined ||
    opened === undefined ||
    (placedIds.length > 0 && !placed.data)
  ) {
    return <div className="skeleton h-96 w-full" />
  }
  return (
    <BallotEditor
      tiers={tiers.data}
      placedPlayers={(placed.data?.items ?? []).filter((p) => p.votable)}
      existing={ballot.data}
      closed={closed}
    />
  )
}

function BallotEditor({
  tiers,
  placedPlayers,
  existing,
  closed,
}: {
  tiers: PointTier[]
  // The players of the saved ballot.
  placedPlayers: Player[]
  existing: Ballot | null
  // The vote is not active: nothing can be placed, moved or saved.
  closed: boolean
}) {
  const queryClient = useQueryClient()
  const [placements, setPlacements] = useState<Placements>(() =>
    initialPlacements(tiers, existing, placedPlayers),
  )
  const [search, setSearch] = useState('')
  const [dragged, setDragged] = useState<Player | null>(null)

  // The votable players by pp, 50 at a time as the list scrolls; the
  // search runs on the server.
  const query = useDebouncedValue(search.trim(), 250)
  const poolPages = useInfiniteQuery({
    queryKey: ['players', 'vote', query],
    queryFn: ({ pageParam }) =>
      api.players(pageParam, { votableOnly: true, search: query }),
    initialPageParam: 0,
    getNextPageParam: nextPageOffset,
  })
  const sentinel = useLoadMore<HTMLLIElement>(
    poolPages.fetchNextPage,
    poolPages.hasNextPage && !poolPages.isFetchingNextPage,
  )

  const loaded = poolPages.data?.pages.flatMap((page) => page.items) ?? []
  // Placed players are kept here, so they stay shown when the search
  // changes the loaded pages.
  const [placedKnown, setPlacedKnown] = useState(
    () => new Map(placedPlayers.map((p) => [p.id, p])),
  )
  const known = new Map([
    ...loaded.map((p): [number, Player] => [p.id, p]),
    ...placedKnown,
  ])

  // A player taken from the list: loaded now, kept from then on.
  function keep(playerId: number) {
    const player = known.get(playerId)
    if (player && !placedKnown.has(playerId)) {
      setPlacedKnown((current) => new Map(current).set(playerId, player))
    }
  }

  const sensors = useSensors(
    // A small distance keeps plain clicks working on draggable cards.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Touch: a swipe scrolls the lists, a long press picks the player up.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  )

  const placedIds = new Set(Object.values(placements).flat())
  const pool = loaded.filter((p) => !placedIds.has(p.id))
  // The list hides placed players: leave them out of the search's count.
  const placedMatching = [...placedIds].filter((id) =>
    known.get(id)?.username.toLowerCase().includes(query.toLowerCase()),
  ).length
  const available = Math.max(
    0,
    (poolPages.data?.pages[0]?.total ?? 0) - placedMatching,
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

  // Saved on its own once the 20 places are filled and something changed.
  const submit = useMutation({
    mutationFn: (entries: BallotEntry[]) => api.submitBallot(entries),
    // One save at a time, in order: the last change is the one kept.
    scope: { id: 'my-ballot' },
    onSuccess: (saved) => {
      if (!queryClient.getQueryData(['my-ballot'])) {
        toast.success('Ton vote a bien été enregistré !')
      }
      queryClient.setQueryData(['my-ballot'], saved)
    },
    onError: (error) => toast.error(error.message),
  })
  const entriesKey = ballotKey(entries)
  const unsaved = entriesKey !== (existing ? ballotKey(existing.entries) : '')
  useEffect(() => {
    if (closed || missing > 0 || !unsaved) {
      return
    }
    const timer = setTimeout(() => submit.mutate(entries), SAVE_DELAY_MS)
    return () => clearTimeout(timer)
    // Only a new placement triggers a save, not each render.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [entriesKey, unsaved, missing])

  function move(playerId: number, to: number | typeof POOL_ID) {
    keep(playerId)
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

  // Click on a list player: highest tier with a free slot.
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
    setDragged(known.get(data.playerId) ?? null)
  }

  // Dropped on a placed player: from the list it takes that player's place
  // (who goes back to the list); from a place, the two swap.
  function dropOnPlayer(data: DragData, target: PlacedData) {
    if (target.playerId === data.playerId) {
      return
    }
    keep(data.playerId)
    setPlacements((current) => {
      const next: Placements = { ...current }
      next[target.points] = current[target.points].map((id) =>
        id === target.playerId ? data.playerId : id,
      )
      if (data.from !== POOL_ID) {
        const from = data.from
        // Same tier: read the list already holding the dragged player twice.
        next[from] = next[from].map((id, index) =>
          id === data.playerId && current[from][index] === data.playerId
            ? target.playerId
            : id,
        )
      }
      return next
    })
  }

  function onDragEnd(event: DragEndEvent) {
    setDragged(null)
    const data = event.active.data.current as DragData
    const overId = event.over?.id
    if (!overId) {
      return
    }
    if (String(overId).startsWith(PLACED_PREFIX)) {
      dropOnPlayer(data, event.over?.data.current as PlacedData)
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
      toast.error(
        `Le palier ${points} pts est complet : dépose sur un joueur pour le remplacer.`,
      )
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
      <div className="flex flex-col gap-5 pb-24 lg:min-h-0 lg:flex-1 lg:pb-0">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <h1 className="text-page">Ton vote</h1>
          </div>
          {existing && (
            <p className="text-sm text-ink-3">
              Vote enregistré le{' '}
              <time
                dateTime={existing.updatedAt}
                className="font-bold text-ink"
              >
                {formatDate(existing.updatedAt)}
              </time>
            </p>
          )}
        </div>

        {closed && (
          <div role="alert" className="alert alert-error font-bold">
            Votes non actifs
          </div>
        )}

        <div className="grid items-start gap-x-6 gap-y-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-[minmax(0,1fr)]">
          <div className="grid items-start gap-3 sm:grid-cols-2 lg:max-h-full lg:overflow-y-auto xl:grid-cols-3">
            {tiers.map((tier) => (
              <TierZone
                key={tier.points}
                tier={tier}
                firstPlace={firstPlaces.get(tier.points) ?? 1}
                players={placements[tier.points]
                  .map((id) => known.get(id))
                  .filter((p): p is Player => p !== undefined)}
                locked={closed}
                onRemove={(playerId) => move(playerId, POOL_ID)}
              />
            ))}
          </div>

          <DropZone
            id={POOL_ID}
            className="well order-first space-y-3 p-3 lg:order-none lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:space-y-0 lg:gap-3"
            activeClassName="bg-paper-3"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl">Joueurs</h2>
              <span className="text-sm text-ink-3">
                {available} disponibles
              </span>
            </div>
            <input
              className="input w-full bg-paper"
              aria-label="Rechercher un joueur"
              placeholder="Rechercher…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {!closed && (
              <p className="flex items-center gap-1.5 text-sm text-ink-2">
                <PlusIcon className="size-4 shrink-0 text-primary" />
                Clique sur un joueur pour le placer à la première place libre,
                ou glisse-le sur une place.
              </p>
            )}
            <ul className="max-h-[40svh] space-y-1.5 overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
              {pool.map((player) => (
                <li key={player.id}>
                  <DraggablePlayer
                    player={player}
                    from={POOL_ID}
                    disabled={closed}
                  >
                    <PlayerChip
                      player={player}
                      locked={closed}
                      onAdd={
                        closed ? undefined : () => addToFirstFreeTier(player.id)
                      }
                    />
                  </DraggablePlayer>
                </li>
              ))}
              {(poolPages.isPending || poolPages.isFetchingNextPage) && (
                <li>
                  <div className="skeleton h-10 w-full" />
                </li>
              )}
              {poolPages.data && pool.length === 0 && (
                <li className="py-2 text-sm text-ink-3">Aucun joueur.</li>
              )}
              <li ref={sentinel} className="h-px" aria-hidden />
            </ul>
          </DropZone>
        </div>

        {/* Fixed on phones; on desktop the last row of the screen. */}
        <div className="fixed inset-x-0 bottom-0 z-[200] border-t border-rule-2 bg-paper lg:static lg:z-auto">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:px-0">
            <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
              <span>
                <span className="font-display text-xl">{entries.length}</span>/
                {totalSlots} joueurs
              </span>
              {!closed && missing > 0 && (
                <span className="font-bold text-signal-text">
                  {missing} place{missing > 1 ? 's' : ''} à remplir
                </span>
              )}
            </p>
            {!closed && (
              <SaveStatus
                missing={missing}
                hasSaved={existing !== null}
                unsaved={unsaved}
                saving={submit.isPending}
                failed={submit.isError && !submit.isPending}
                onRetry={() => submit.mutate(entries)}
              />
            )}
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {dragged && <PlayerChip player={dragged} lifted />}
      </DragOverlay>
    </DndContext>
  )
}

// Where the automatic save stands.
function SaveStatus({
  missing,
  hasSaved,
  unsaved,
  saving,
  failed,
  onRetry,
}: {
  missing: number
  hasSaved: boolean
  unsaved: boolean
  saving: boolean
  failed: boolean
  onRetry: () => void
}) {
  if (missing > 0) {
    return (
      <p className="text-sm text-ink-3">
        {hasSaved && unsaved
          ? 'Ton vote enregistré reste le précédent tant que les 20 places ne sont pas remplies.'
          : 'Ton vote s’enregistre dès que les 20 places sont remplies.'}
      </p>
    )
  }
  if (failed && unsaved) {
    return (
      <div className="flex items-center gap-3">
        <p className="text-sm font-bold text-error">Vote non enregistré</p>
        <button className="btn btn-outline btn-sm" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    )
  }
  return (
    <p className="text-sm font-bold" role="status">
      {saving || unsaved ? (
        <span className="text-ink-3">Enregistrement…</span>
      ) : (
        <span className="text-success">Vote enregistré</span>
      )}
    </p>
  )
}

function TierZone({
  tier,
  firstPlace,
  players,
  locked,
  onRemove,
}: {
  tier: PointTier
  // Place number of the tier's first slot.
  firstPlace: number
  players: Player[]
  // The vote is not active: players stay where they are.
  locked: boolean
  onRemove: (playerId: number) => void
}) {
  const full = players.length >= tier.slots
  return (
    <DropZone
      id={tierDropId(tier.points)}
      className="space-y-2 rounded-box bg-paper-2 p-2.5"
      activeClassName={
        full ? 'bg-paper-3' : 'bg-paper-3 outline-2 outline-signal'
      }
    >
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <p className="font-display text-xl leading-none">
          {tier.points}
          <span className="ml-1 font-sans text-sm font-bold">pts</span>
        </p>
      </div>
      <div className="grid gap-3">
        {players.map((player, index) => (
          <DraggablePlayer
            key={player.id}
            player={player}
            from={tier.points}
            disabled={locked}
          >
            <PlayerChip
              player={player}
              place={firstPlace + index}
              locked={locked}
              onRemove={locked ? undefined : () => onRemove(player.id)}
            />
          </DraggablePlayer>
        ))}
        {Array.from({ length: tier.slots - players.length }, (_, i) => (
          <div
            key={i}
            className="flex h-10 items-center gap-2 rounded-field px-1.5 text-sm text-ink-3 outline-1 -outline-offset-1 outline-ink-3 outline-dashed"
          >
            <PlaceNumber place={firstPlace + players.length + i} />
            {locked ? 'Place libre' : 'Dépose un joueur'}
          </div>
        ))}
      </div>
    </DropZone>
  )
}

function PlaceNumber({ place }: { place: number }) {
  return (
    <span className="w-6 shrink-0 text-center font-display text-base leading-none text-ink-3">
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
  disabled = false,
  children,
}: {
  player: Player
  from: DragData['from']
  // Neither dragged nor a drop target.
  disabled?: boolean
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `player:${player.id}`,
    data: { playerId: player.id, from } satisfies DragData,
    disabled,
  })
  // A placed player is also a drop target, to swap or replace it.
  const drop = useDroppable({
    id: `${PLACED_PREFIX}${player.id}`,
    data:
      from === POOL_ID
        ? undefined
        : ({ playerId: player.id, points: from } satisfies PlacedData),
    disabled: disabled || from === POOL_ID,
  })
  return (
    <div
      ref={(node) => {
        setNodeRef(node)
        drop.setNodeRef(node)
      }}
      {...attributes}
      {...listeners}
      className={cn(
        // No iOS callout menu on the long press that starts a drag.
        '[-webkit-touch-callout:none] rounded-field',
        isDragging && 'opacity-30',
        drop.isOver && 'outline-2 outline-offset-1 outline-signal',
      )}
    >
      {children}
    </div>
  )
}

function PlayerChip({
  player,
  place,
  lifted,
  locked,
  onAdd,
  onRemove,
}: {
  player: Player
  // Place on the ballot, once the player is placed.
  place?: number
  // Rendered in the drag overlay, under the pointer.
  lifted?: boolean
  // The vote is not active: shown, not movable.
  locked?: boolean
  // List players: a click puts them at the first free place.
  onAdd?: () => void
  onRemove?: () => void
}) {
  return (
    <div
      onClick={onAdd}
      title={onAdd ? 'Placer à la première place libre' : undefined}
      className={cn(
        'flex h-10 items-center gap-2 rounded-field border border-rule-2 bg-paper px-1.5 transition-colors select-none',
        !locked && 'cursor-grab',
        lifted &&
          'cursor-grabbing shadow-[0_8px_20px_var(--color-shadow)] motion-safe:-rotate-1',
        onAdd && 'group cursor-pointer hover:border-primary hover:bg-paper-3',
      )}
    >
      {place !== undefined && <PlaceNumber place={place} />}
      {!locked && <DotsSixVerticalIcon className="shrink-0 text-ink-3" />}
      <PlayerAvatar
        username={player.username}
        avatarUrl={player.avatarUrl}
        className="size-7 shrink-0"
      />
      <p className="min-w-0 flex-1 truncate text-sm font-bold">
        {player.username}
      </p>
      {onAdd && (
        <button
          className="btn btn-square btn-sm btn-soft btn-primary group-hover:btn-active"
          aria-label={`Placer ${player.username} à la première place libre`}
          // Keep the click from starting a drag; the chip's click places it.
          onPointerDown={(event) => event.stopPropagation()}
          tabIndex={-1}
        >
          <PlusIcon weight="bold" />
        </button>
      )}
      {onRemove && (
        <button
          className="btn btn-ghost btn-square btn-sm"
          aria-label={`Retirer ${player.username}`}
          // Keep the click from starting a drag.
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            onRemove()
          }}
        >
          <XIcon />
        </button>
      )}
    </div>
  )
}

// A saved player who can no longer receive votes is left out: their place
// frees up for the voter to fill again.
function initialPlacements(
  tiers: PointTier[],
  existing: Ballot | null,
  votable: Player[],
): Placements {
  const votableIds = new Set(votable.map((player) => player.id))
  const placements: Placements = {}
  for (const tier of tiers) {
    placements[tier.points] = (existing?.entries ?? [])
      .filter(
        (entry) =>
          entry.points === tier.points && votableIds.has(entry.playerId),
      )
      .map((entry) => entry.playerId)
      .slice(0, tier.slots)
  }
  return placements
}
