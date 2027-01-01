import {
  DndContext,
  DragOverlay,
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
import { PlusIcon, XIcon } from '@phosphor-icons/react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import { Pagination } from '@/components/pagination'
import { PlayerAvatar } from '@/components/player-avatar'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useRefetchAt } from '@/hooks/use-refetch-at'
import { useSession } from '@/hooks/use-session'
import {
  api,
  LOGIN_URL,
  PAGE_SIZE,
  type Ballot,
  type BallotEntry,
  type Player,
  type PointTier,
} from '@/lib/api'
import { formatDate, formatNumber } from '@/lib/format'
import { tierColor } from '@/lib/tier-color'
import { cn } from '@/lib/utils'

type Placements = Record<number, (number | null)[]>

const tierDropId = (points: number) => `tier:${points}`
const PLACED_PREFIX = 'placed:'
const SLOT_PREFIX = 'slot:'
const SAVE_DELAY_MS = 600

const ballotKey = (entries: BallotEntry[]) =>
  entries
    .map((entry) => `${entry.playerId}:${entry.points}`)
    .sort()
    .join(',')

interface PlaceOption {
  place: number
  points: number
  playerId: number | undefined
  name: string | null
}

interface PlacedData {
  playerId: number
  points: number
}

interface DragData {
  playerId: number
  from: number
}

const collisionDetection: CollisionDetection = (args) => {
  const self = `${PLACED_PREFIX}${(args.active.data.current as DragData).playerId}`
  const pointer = pointerWithin(args).filter((hit) => hit.id !== self)
  const hits = pointer.length > 0 ? pointer : rectIntersection(args)
  const onPlayer = hits.filter((hit) =>
    String(hit.id).startsWith(PLACED_PREFIX),
  )
  if (onPlayer.length > 0) {
    return onPlayer
  }
  const onSlot = hits.filter((hit) => String(hit.id).startsWith(SLOT_PREFIX))
  return onSlot.length > 0 ? onSlot : hits.filter((hit) => hit.id !== self)
}

export function VotePage() {
  const session = useSession()
  const user = session.data
  const status = useQuery({
    queryKey: ['vote-status'],
    queryFn: api.voteStatus,
  })
  useRefetchAt(status.data?.openAt, ['vote-status'])
  useRefetchAt(status.data?.closeAt, ['vote-status'])

  if (session.isPending || status.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (!user) {
    return (
      <section className="max-w-lg space-y-4">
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
        className="alert alert-error alert-soft flex max-w-lg flex-col items-start gap-1"
      >
        <h1 className="text-xl font-bold">Tu ne peux pas voter</h1>
        <div>{user.voteBlockers.join(' ')}</div>
      </div>
    )
  }
  return <BallotForm closed={status.data?.open === false} />
}

function BallotForm({ closed }: { closed: boolean }) {
  const tiers = useQuery({ queryKey: ['tiers'], queryFn: api.tiers })
  const ballot = useQuery({ queryKey: ['my-ballot'], queryFn: api.myBallot })
  const [opened, setOpened] = useState<Ballot | null | undefined>(undefined)
  if (opened === undefined && ballot.data !== undefined) {
    setOpened(ballot.data)
  }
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
  placedPlayers: Player[]
  existing: Ballot | null
  closed: boolean
}) {
  const queryClient = useQueryClient()
  const [placements, setPlacements] = useState<Placements>(() =>
    initialPlacements(tiers, existing, placedPlayers),
  )
  const [picking, setPicking] = useState<{
    tier: PointTier
    place: number
  } | null>(null)
  const [dragged, setDragged] = useState<Player | null>(null)
  const [notice, setNotice] = useState('')
  const pendingFocus = useRef<string | null>(null)
  useEffect(() => {
    if (pendingFocus.current) {
      document.getElementById(pendingFocus.current)?.focus()
      pendingFocus.current = null
    }
  })

  const [placedKnown, setPlacedKnown] = useState(
    () => new Map(placedPlayers.map((p) => [p.id, p])),
  )
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  )

  const entries: BallotEntry[] = tiers.flatMap((tier) =>
    placements[tier.points]
      .filter((id) => id !== null)
      .map((playerId) => ({ playerId, points: tier.points })),
  )
  const totalSlots = tiers.reduce((sum, tier) => sum + tier.slots, 0)
  const missing = totalSlots - entries.length
  const firstPlaces = new Map<number, number>()
  tiers.reduce((place, tier) => {
    firstPlaces.set(tier.points, place)
    return place + tier.slots
  }, 1)

  const submit = useMutation({
    mutationFn: (entries: BallotEntry[]) => api.submitBallot(entries),
    scope: { id: 'my-ballot' },
    onSuccess: (saved) => {
      // When the ballot gets all its places, and so starts to count.
      const before = queryClient.getQueryData<Ballot | null>(['my-ballot'])
      if (saved.complete && !before?.complete) {
        toast.success('Ton vote a bien été enregistré !')
      }
      queryClient.setQueryData(['my-ballot'], saved)
    },
    onError: (error) => toast.error(error.message),
  })
  const entriesKey = ballotKey(entries)
  const unsaved = entriesKey !== (existing ? ballotKey(existing.entries) : '')
  const save = useEffectEvent(() => submit.mutate(entries))
  useEffect(() => {
    // Unfinished ballots too, so leaving the page loses nothing.
    if (closed || !unsaved) {
      return
    }
    const timer = setTimeout(save, SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [entriesKey, unsaved, closed])

  function move(playerId: number, to: number | null) {
    setPlacements((current) => {
      const next: Placements = {}
      for (const tier of tiers) {
        const first = firstPlaces.get(tier.points) ?? 1
        next[tier.points] = current[tier.points].map((id, index) => {
          if (first + index === to) {
            return playerId
          }
          return id === playerId ? null : id
        })
      }
      return next
    })
  }

  function pick(player: Player) {
    if (!picking) {
      return
    }
    const { place } = picking
    const next = places.find(
      (option) => option.name === null && option.place !== place,
    )
    pendingFocus.current = next
      ? `slot-${next.place}`
      : `place-${player.id}`
    setNotice(`${player.username} placé en #${place}.`)
    setPlacedKnown((current) => new Map(current).set(player.id, player))
    move(player.id, place)
    setPicking(null)
  }

  function nameOf(playerId: number) {
    return placedKnown.get(playerId)?.username ?? 'Joueur'
  }

  function remove(playerId: number) {
    const current = places.find((option) => option.playerId === playerId)
    pendingFocus.current = `slot-${current?.place}`
    setNotice(`${nameOf(playerId)} retiré.`)
    move(playerId, null)
  }

  const places: PlaceOption[] = tiers.flatMap((tier) =>
    placements[tier.points].map((id, index) => ({
      place: (firstPlaces.get(tier.points) ?? 1) + index,
      points: tier.points,
      playerId: id ?? undefined,
      name: id === null ? null : nameOf(id),
    })),
  )

  function moveToPlace(playerId: number, place: number) {
    const target = places.find((option) => option.place === place)
    if (!target) {
      return
    }
    pendingFocus.current = `place-${playerId}`
    if (target.playerId !== undefined) {
      swap(playerId, target.playerId)
      setNotice(
        `${nameOf(playerId)} et ${nameOf(target.playerId)} ont échangé leurs places.`,
      )
    } else {
      move(playerId, place)
      setNotice(`${nameOf(playerId)} déplacé en #${place}.`)
    }
  }

  function onDragStart(event: DragStartEvent) {
    const data = event.active.data.current as DragData
    setDragged(placedKnown.get(data.playerId) ?? null)
  }

  function swap(first: number, second: number) {
    setPlacements((current) => {
      const next: Placements = {}
      for (const tier of tiers) {
        next[tier.points] = current[tier.points].map((id) => {
          if (id === first) {
            return second
          }
          return id === second ? first : id
        })
      }
      return next
    })
  }

  function onDragEnd(event: DragEndEvent) {
    setDragged(null)
    const data = event.active.data.current as DragData
    const overId = String(event.over?.id ?? '')
    if (overId.startsWith(PLACED_PREFIX)) {
      swap(data.playerId, (event.over!.data.current as PlacedData).playerId)
      return
    }
    if (overId.startsWith(SLOT_PREFIX)) {
      move(data.playerId, Number(overId.slice(SLOT_PREFIX.length)))
      return
    }
    if (!overId.startsWith('tier:')) {
      return
    }
    const points = Number(overId.slice('tier:'.length))
    if (points === data.from) {
      return
    }
    const inTier = places.filter((option) => option.points === points)
    const free = inTier.find((option) => option.playerId === undefined)
    if (free) {
      move(data.playerId, free.place)
      return
    }
    const last = inTier[inTier.length - 1]?.playerId
    if (last !== undefined) {
      swap(data.playerId, last)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragged(null)}
    >
      <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <div className="space-y-1">
            <h1 className="text-page max-md:sr-only">Ton vote</h1>
            {!closed && (
              <p className="text-sm text-ink-2">
                Clique sur une place libre pour choisir un joueur. Glisse un
                joueur ou utilise le menu # pour changer sa place.
              </p>
            )}
          </div>
          {existing && (
            <p className="text-sm text-ink-3">
              Enregistré le{' '}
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
          <p role="status" className="alert alert-warning alert-soft text-ink">
            Le vote n’est pas ouvert : le classement ne peut pas être modifié.
          </p>
        )}

        <p className="sr-only" aria-live="polite">
          {notice}
        </p>

        <ol
          aria-label="Ton classement"
          tabIndex={closed ? 0 : undefined}
          className="divide-y divide-rule lg:min-h-0 lg:overflow-y-auto"
        >
          {tiers.map((tier, index) => (
            <li key={tier.points}>
              <TierZone
                tier={tier}
                color={tierColor(index, tiers.length)}
                firstPlace={firstPlaces.get(tier.points) ?? 1}
                players={placements[tier.points].map((id) =>
                  id === null ? null : (placedKnown.get(id) ?? null),
                )}
                places={places}
                locked={closed}
                onPick={(place) => setPicking({ tier, place })}
                onMove={moveToPlace}
                onRemove={remove}
              />
            </li>
          ))}
        </ol>

        <div className="sticky bottom-0 z-[200] -mx-4 border-t border-rule-2 bg-paper sm:-mx-6 lg:static lg:z-auto lg:mx-0 lg:bg-transparent">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6 lg:px-0">
            <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
              <span>
                <span className="text-xl font-bold">{entries.length}</span> sur{' '}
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

      {picking && !closed && (
        <PlayerPicker
          title={`Choisir un joueur pour ${tierLabel(
            firstPlaces.get(picking.tier.points) ?? 1,
            picking.tier.slots,
          )}`}
          places={places}
          onPick={pick}
          onClose={() => setPicking(null)}
        />
      )}

      <DragOverlay dropAnimation={null}>
        {dragged && <PlayerChip player={dragged} lifted />}
      </DragOverlay>
    </DndContext>
  )
}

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
  if (failed && unsaved) {
    return (
      <div className="flex items-center gap-3">
        <p className="text-sm font-bold text-error">
          {missing > 0 ? 'Brouillon non enregistré' : 'Vote non enregistré'}
        </p>
        <button className="btn btn-outline btn-sm" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    )
  }
  if (missing > 0 && !saving && !unsaved) {
    return (
      <p className="text-sm text-ink-2" role="status">
        {hasSaved
          ? 'Brouillon enregistré : il ne compte pas tant que les 20 places ne sont pas remplies.'
          : 'Ton vote s’enregistre au fur et à mesure et compte une fois les 20 places remplies.'}
      </p>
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
  color,
  firstPlace,
  players,
  places,
  locked,
  onPick,
  onMove,
  onRemove,
}: {
  tier: PointTier
  color: string
  firstPlace: number
  players: (Player | null)[]
  places: PlaceOption[]
  locked: boolean
  onPick: (place: number) => void
  onMove: (playerId: number, place: number) => void
  onRemove: (playerId: number) => void
}) {
  const full = players.every((player) => player !== null)
  return (
    <DropZone
      id={tierDropId(tier.points)}
      className="flex gap-3 rounded-field px-1 py-1.5"
      activeClassName={
        full ? 'bg-paper-3' : 'bg-paper-3 outline-2 outline-signal'
      }
    >
      <span aria-hidden className={cn('w-1 shrink-0 rounded-full', color)} />
      <h2 className="w-16 shrink-0 self-center font-sans leading-tight">
        <span className="block text-base font-bold">
          {tierLabel(firstPlace, tier.slots)}
        </span>
        <span className="block text-xs font-medium text-ink-2">
          {tier.points} {tier.points > 1 ? 'pts' : 'pt'}
        </span>
      </h2>
      <div className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-1.5">
        {players.map((player, index) => {
          const place = firstPlace + index
          if (player) {
            return (
              <DraggablePlayer
                key={player.id}
                player={player}
                from={tier.points}
                disabled={locked}
              >
                <PlayerChip
                  player={player}
                  place={place}
                  places={places}
                  locked={locked}
                  onMove={(to) => onMove(player.id, to)}
                  onRemove={locked ? undefined : () => onRemove(player.id)}
                />
              </DraggablePlayer>
            )
          }
          const slot =
            'flex h-11 w-full items-center gap-2 rounded-field border border-dashed border-ink-3/60 px-3 text-sm'
          return locked ? (
            <div key={`slot-${place}`} className={cn(slot, 'text-ink-3')}>
              <span className="font-bold">#{place}</span>
              Place libre
            </div>
          ) : (
            <DropZone
              key={`slot-${place}`}
              id={`${SLOT_PREFIX}${place}`}
              className="rounded-field"
              activeClassName="outline-2 outline-offset-1 outline-signal"
            >
              <button
                type="button"
                id={`slot-${place}`}
                onClick={() => onPick(place)}
                className={cn(
                  slot,
                  'cursor-pointer text-ink-2 transition-colors hover:border-primary hover:bg-paper-3 hover:text-ink',
                )}
              >
                <span className="font-bold">#{place}</span>
                <span className="flex-1 text-left">Choisir un joueur</span>
                <PlusIcon aria-hidden weight="bold" />
              </button>
            </DropZone>
          )
        })}
      </div>
    </DropZone>
  )
}

function tierLabel(firstPlace: number, slots: number) {
  return slots > 1
    ? `#${firstPlace}-${firstPlace + slots - 1}`
    : `#${firstPlace}`
}

function PlayerPicker({
  title,
  places,
  onPick,
  onClose,
}: {
  title: string
  places: PlaceOption[]
  onPick: (player: Player) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const query = useDebouncedValue(search.trim(), 250)
  const { data, isPending, error } = useQuery({
    queryKey: ['players', 'vote', query, page],
    queryFn: () =>
      api.players(page * PAGE_SIZE, { votableOnly: true, search: query }),
    placeholderData: keepPreviousData,
  })
  const placeOf = new Map(
    places.map((option) => [option.playerId, option.place]),
  )

  useEffect(() => {
    dialog.current?.showModal()
    input.current?.focus()
  }, [])

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="picker-title"
      className="modal"
    >
      <div className="modal-box flex h-[min(44rem,85svh)] w-11/12 max-w-4xl flex-col gap-3 border border-rule-2 p-4 verre">
        <div className="flex items-center justify-between gap-3">
          <h2 id="picker-title" className="text-xl">
            {title}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-square btn-sm"
            aria-label="Fermer"
            onClick={onClose}
          >
            <XIcon />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            ref={input}
            type="search"
            className="input w-full max-w-xs bg-paper"
            aria-label="Rechercher un joueur"
            placeholder="Rechercher un joueur"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
            }}
          />
          <p role="status" className="text-sm text-ink-2">
            {data &&
              `${formatNumber(data.total)} joueur${data.total > 1 ? 's' : ''}, par pp`}
          </p>
        </div>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto p-0.5">
          {error && <p className="text-error">{error.message}</p>}
          {isPending && <div className="skeleton h-full w-full" />}
          {data && data.items.length === 0 && (
            <p className="text-sm text-ink-2">Aucun joueur ne correspond.</p>
          )}
          <ul
            aria-label="Joueurs éligibles"
            className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3"
          >
            {data?.items.map((player) => {
              const placed = placeOf.get(player.id)
              return (
                <li key={player.id}>
                  <button
                    type="button"
                    disabled={placed !== undefined}
                    onClick={() => onPick(player)}
                    className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-field border border-rule-2 bg-paper px-2 text-left transition-colors hover:border-primary hover:bg-paper-3 disabled:cursor-default disabled:border-rule disabled:bg-transparent disabled:text-ink-3"
                  >
                    <PlayerAvatar
                      username={player.username}
                      avatarUrl={player.avatarUrl}
                      className="size-7 shrink-0"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">
                      {player.username}
                    </span>
                    <span className="text-xs whitespace-nowrap">
                      {placed !== undefined
                        ? `Déjà #${placed}`
                        : `${formatNumber(player.pp)} pp`}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {data && (
          <Pagination
            label="Pages de joueurs"
            page={page}
            total={data.total}
            onChange={(next) => {
              setPage(next)
              list.current?.scrollTo({ top: 0 })
            }}
          />
        )}
      </div>
      <div className="modal-backdrop" onClick={onClose} aria-hidden />
    </dialog>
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
  from: number
  disabled?: boolean
  children: ReactNode
}) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `player:${player.id}`,
    data: { playerId: player.id, from } satisfies DragData,
    disabled,
  })
  const drop = useDroppable({
    id: `${PLACED_PREFIX}${player.id}`,
    data: { playerId: player.id, points: from } satisfies PlacedData,
    disabled,
  })
  return (
    <div
      ref={(node) => {
        setNodeRef(node)
        drop.setNodeRef(node)
      }}
      {...listeners}
      className={cn(
        '[-webkit-touch-callout:none] rounded-field',
        isDragging && 'opacity-30',
        drop.isOver && 'outline-2 outline-offset-1 outline-signal',
      )}
    >
      {children}
    </div>
  )
}

const keepFromDrag = {
  onMouseDown: (event: SyntheticEvent) => event.stopPropagation(),
  onTouchStart: (event: SyntheticEvent) => event.stopPropagation(),
}

function PlayerChip({
  player,
  place,
  places,
  lifted,
  locked,
  onMove,
  onRemove,
}: {
  player: Player
  place?: number
  places?: PlaceOption[]
  lifted?: boolean
  locked?: boolean
  onMove?: (place: number) => void
  onRemove?: () => void
}) {
  return (
    <div
      className={cn(
        'flex h-11 items-center gap-2 rounded-field border border-rule-2 bg-paper-2 px-1.5 transition-colors select-none',
        !locked && 'cursor-grab',
        lifted &&
          'cursor-grabbing shadow-[0_8px_20px_var(--color-shadow)] motion-safe:-rotate-1',
      )}
    >
      {place !== undefined &&
        (places && onMove && !locked ? (
          <select
            id={`place-${player.id}`}
            className="select select-sm w-18 shrink-0 cursor-pointer bg-paper pl-2 font-bold"
            aria-label={`Place de ${player.username}`}
            value={place}
            onChange={(event) => onMove(Number(event.target.value))}
            {...keepFromDrag}
          >
            {places.map((option) => (
              <option key={option.place} value={option.place}>
                #{option.place}
                {option.place !== place &&
                  option.name !== null &&
                  ` (${option.name})`}
              </option>
            ))}
          </select>
        ) : (
          <span className="w-9 shrink-0 text-center font-bold">#{place}</span>
        ))}
      <PlayerAvatar
        username={player.username}
        avatarUrl={player.avatarUrl}
        className="size-8 shrink-0"
      />
      <p className="min-w-0 flex-1 truncate text-sm font-bold">
        {player.username}
      </p>
      {onRemove && (
        <button
          type="button"
          className="btn btn-ghost btn-square btn-sm"
          aria-label={`Retirer ${player.username}`}
          {...keepFromDrag}
          onClick={onRemove}
        >
          <XIcon />
        </button>
      )}
    </div>
  )
}

function initialPlacements(
  tiers: PointTier[],
  existing: Ballot | null,
  votable: Player[],
): Placements {
  const votableIds = new Set(votable.map((player) => player.id))
  const placements: Placements = {}
  for (const tier of tiers) {
    const saved = (existing?.entries ?? [])
      .filter(
        (entry) =>
          entry.points === tier.points && votableIds.has(entry.playerId),
      )
      .map((entry) => entry.playerId)
    placements[tier.points] = Array.from(
      { length: tier.slots },
      (_, index) => saved[index] ?? null,
    )
  }
  return placements
}
