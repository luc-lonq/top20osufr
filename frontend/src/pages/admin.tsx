import { TrashIcon } from '@phosphor-icons/react'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CountryFlag } from '@/components/country-flag'
import { DateTimePicker } from '@/components/date-time-picker'
import { PlayerAvatar } from '@/components/player-avatar'
import { useLoadMore } from '@/hooks/use-load-more'
import { useRefetchAt } from '@/hooks/use-refetch-at'
import { useSession } from '@/hooks/use-session'
import { useSyncStatus } from '@/hooks/use-sync-status'
import {
  type AdminBadge,
  api,
  nextPageOffset,
  type Player,
  type Result,
} from '@/lib/api'
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatRank,
} from '@/lib/format'
import { cn } from '@/lib/utils'

// Mirrors the backend rule, to highlight low playcounts.
const MIN_CANDIDATE_YEAR_PLAYCOUNT = 5000

export function AdminPage() {
  const session = useSession()
  if (session.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (!session.data?.isAdmin) {
    return <p className="font-semibold">Accès réservé aux admins.</p>
  }

  return (
    <div className="space-y-8">
      <h1 className="text-page">Admin</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <VoteSwitch />
        <FreezeSwitch />
      </div>
      <ScheduleAdmin />
      {/* daisyUI radio tabs: each tab's panel follows its input. */}
      <div role="tablist" className="tabs tabs-border">
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Joueurs"
          defaultChecked
        />
        <div role="tabpanel" className="tab-content pt-6">
          <PlayersAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Résultats"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <ResultsAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Bulletins"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <BallotsAdmin />
        </div>
        <input
          type="radio"
          name="admin-tabs"
          role="tab"
          className="tab"
          aria-label="Badges"
        />
        <div role="tabpanel" className="tab-content pt-6">
          <BadgesAdmin />
        </div>
      </div>
    </div>
  )
}

function PlayersAdmin() {
  const queryClient = useQueryClient()
  // By pp, 50 at a time as the table scrolls.
  const players = useInfiniteQuery({
    queryKey: ['players', 'admin'],
    queryFn: ({ pageParam }) => api.players(pageParam),
    initialPageParam: 0,
    getNextPageParam: nextPageOffset,
  })
  const sentinel = useLoadMore(
    players.fetchNextPage,
    players.hasNextPage && !players.isFetchingNextPage,
  )
  const [user, setUser] = useState('')
  const [importCount, setImportCount] = useState(100)
  const sync = useSyncStatus()

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['players'] })
  const onError = (error: Error) => toast.error(error.message)

  const add = useMutation({
    mutationFn: () => api.addPlayer(user),
    onSuccess: (player) => {
      toast.success(`${player.username} ajouté`)
      setUser('')
      invalidate()
    },
    onError,
  })
  const importPlayers = useMutation({
    mutationFn: () => api.importPlayers(importCount),
    onSuccess: (imported) => {
      toast.success(`${imported.length} joueurs importés`)
      invalidate()
    },
    onError,
  })
  const refresh = useMutation({
    mutationFn: api.refreshPlayers,
    onSuccess: () => {
      toast.success('Stats mises à jour')
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['sync-status'] })
    },
    onError,
  })

  return (
    <div className="space-y-10">
      <div className="well grid gap-x-8 gap-y-6 p-5 md:grid-cols-3">
        <div className="space-y-2">
          <label htmlFor="add-player" className="block text-sm font-bold">
            Ajouter un joueur
          </label>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              add.mutate()
            }}
          >
            <input
              id="add-player"
              className="input w-full bg-paper"
              placeholder="Pseudo ou id osu!"
              value={user}
              onChange={(event) => setUser(event.target.value)}
            />
            <button
              className="btn btn-primary"
              type="submit"
              disabled={sync.frozen || !user.trim() || add.isPending}
            >
              Ajouter
            </button>
          </form>
        </div>
        <div className="space-y-2">
          <label htmlFor="import-count" className="block text-sm font-bold">
            Importer le classement FR
          </label>
          <div className="flex gap-2">
            <input
              id="import-count"
              className="input w-full w-24 bg-paper"
              type="number"
              min={1}
              max={500}
              value={importCount}
              onChange={(event) => setImportCount(Number(event.target.value))}
            />
            <button
              className="btn btn-primary"
              disabled={sync.frozen || importPlayers.isPending}
              onClick={() => importPlayers.mutate()}
            >
              {importPlayers.isPending ? 'Import…' : 'Importer le top'}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-bold">Stats osu!</p>
          <p className="text-sm text-ink-2">
            {sync.frozen
              ? 'Figées pour le vote : plus aucune mise à jour.'
              : 'Synchro automatique toutes les 6 h.'}
          </p>
          <button
            className="btn btn-outline bg-paper"

            disabled={sync.frozen || refresh.isPending}
            onClick={() => refresh.mutate()}
          >
            {refresh.isPending ? 'Mise à jour…' : 'Rafraîchir tous les joueurs'}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border-t border-rule-2">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Joueur</th>
                <th className="text-right">Rang</th>
                <th className="text-right">Playcount 2026</th>
                <th>Statut</th>
                <th>Éligible</th>
                <th>Note admin</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {players.isPending && (
                <tr>
                  <td colSpan={7}>
                    <div className="skeleton h-8 w-full" />
                  </td>
                </tr>
              )}
              {players.data?.pages
                .flatMap((page) => page.items)
                .map((player) => (
                  <PlayerAdminRow
                    key={player.id}
                    player={player}
                    onChanged={invalidate}
                  />
                ))}
              {players.isFetchingNextPage && (
                <tr>
                  <td colSpan={7}>
                    <div className="skeleton h-8 w-full" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div ref={sentinel} className="h-px" aria-hidden />
      </div>
    </div>
  )
}

function PlayerAdminRow({
  player,
  onChanged,
}: {
  player: Player
  onChanged: () => void
}) {
  const [note, setNote] = useState(player.adminNote)
  const update = useMutation({
    mutationFn: (changes: { eligible?: boolean | null; adminNote?: string }) =>
      api.updatePlayer(player.id, changes),
    onSuccess: onChanged,
    onError: (error) => toast.error(error.message),
  })
  const remove = useMutation({
    mutationFn: () => api.deletePlayer(player.id),
    onSuccess: onChanged,
    onError: (error) => toast.error(error.message),
  })

  return (
    <tr>
      <td>
        <Link
          to={`/players/${player.id}`}
          className="flex items-center gap-2 font-bold underline-offset-4 hover:underline"
        >
          <PlayerAvatar
            username={player.username}
            avatarUrl={player.avatarUrl}
            className="size-7"
          />
          <CountryFlag countryCode={player.countryCode} /> {player.username}
        </Link>
      </td>
      <td className="text-right">{formatRank(player.globalRank)}</td>
      <td
        className={cn(
          'text-right',
          player.yearPlayCount < MIN_CANDIDATE_YEAR_PLAYCOUNT &&
            'font-bold text-signal-text',
        )}
      >
        {formatNumber(player.yearPlayCount)}
      </td>
      <td>
        {player.votable ? (
          <span className="text-sm">Votable</span>
        ) : (
          <span className="text-sm font-bold text-signal-text">
            {player.ineligibilityReasons.join(', ')}
          </span>
        )}
      </td>
      <td>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            role="switch"
            className="toggle toggle-sm toggle-primary"
            checked={player.eligible}
            disabled={update.isPending}
            onChange={(event) =>
              update.mutate({ eligible: event.target.checked })
            }
          />
          {player.eligibilityOverridden ? (
            <button
              className="btn btn-link btn-xs px-0"

              title="Revenir à la règle des 5 000 playcount"
              disabled={update.isPending}
              onClick={() => update.mutate({ eligible: null })}
            >
              Manuel, revenir en auto
            </button>
          ) : (
            <span className="text-xs text-ink-3">Auto</span>
          )}
        </div>
      </td>
      <td>
        <input
          className="input w-full h-8 min-w-48"
          aria-label={`Note admin pour ${player.username}`}
          placeholder="Raison, ex. restricted 6 mois"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== player.adminNote) {
              update.mutate({ adminNote: note })
            }
          }}
        />
      </td>
      <td>
        <button
          className="btn btn-ghost btn-square"

          aria-label={`Retirer ${player.username}`}
          disabled={remove.isPending}
          onClick={() => {
            if (confirm(`Retirer ${player.username} de la liste ?`)) {
              remove.mutate()
            }
          }}
        >
          <TrashIcon />
        </button>
      </td>
    </tr>
  )
}

function ResultsAdmin() {
  const results = useQuery({ queryKey: ['results'], queryFn: api.results })

  if (results.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (results.error) {
    return <p className="text-error">{results.error.message}</p>
  }
  const { countedBallots, excludedBallots } = results.data

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-2">
        <span className="font-bold text-ink">{countedBallots}</span> bulletin(s)
        comptés, <span className="font-bold text-ink">{excludedBallots}</span>{' '}
        exclu(s).
      </p>
      <ol className="ruled border-b border-b-rule">
        {results.data.results.map((result, index) => (
          <li key={result.playerId}>
            <ResultCard result={result} position={index + 1} />
          </li>
        ))}
      </ol>
    </div>
  )
}

function ResultCard({
  result,
  position,
}: {
  result: Result
  position: number
}) {
  const inTop = position <= 20
  return (
    <div className={cn('flex items-center gap-4 py-3', !inTop && 'text-ink-3')}>
      <span
        className={cn(
          'flex size-12 shrink-0 items-center justify-center rounded-field font-display text-xl',
          position === 1 && 'bg-ink text-paper',
          position === 2 && 'outline-1 -outline-offset-1 outline-rule-2',
          position === 3 && 'bg-signal text-signal-ink',
        )}
      >
        {position}
      </span>
      <PlayerAvatar
        username={result.username}
        avatarUrl={result.avatarUrl}
        className="size-12 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <Link
          to={`/players/${result.playerId}`}
          className="block truncate text-lg font-bold underline-offset-4 hover:underline"
        >
          {result.username}
        </Link>
        <p className="truncate text-xs text-ink-3">
          {Object.entries(result.pointsBreakdown)
            .sort(([a], [b]) => Number(b) - Number(a))
            .map(([points, count]) => `${points}pts×${count}`)
            .join(', ')}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-display text-figure leading-none">{result.points}</p>
        <p className="mt-1 text-xs text-ink-3">
          {result.votes} vote{result.votes > 1 ? 's' : ''}
        </p>
      </div>
    </div>
  )
}

// Opens or closes the vote now. It also opens at the data freeze and
// closes at its close date: the switch follows.
function VoteSwitch() {
  const queryClient = useQueryClient()
  const status = useQuery({
    queryKey: ['vote-status'],
    queryFn: api.voteStatus,
  })
  const sync = useSyncStatus()
  useRefetchAt(status.data?.closeAt, ['vote-status'])
  useRefetchAt(sync.status?.freezeAt, ['vote-status', 'sync-status'])
  const update = useMutation({
    mutationFn: api.updateVoteStatus,
    onSuccess: (next) => {
      queryClient.setQueryData(['vote-status'], next)
      toast.success(next.open ? 'Vote ouvert.' : 'Vote fermé.')
    },
    onError: (error) => toast.error(error.message),
  })
  const open = status.data?.open
  return (
    <div className="well flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
      <div className="space-y-1">
        <p className="font-bold">
          Vote{' '}
          {open === undefined ? (
            '…'
          ) : open ? (
            <span className="text-success">ouvert</span>
          ) : (
            <span className="text-error">fermé</span>
          )}
        </p>
        <p className="text-sm text-ink-2">
          Fermé, personne ne peut envoyer ni modifier de bulletin. Les bulletins
          déjà envoyés sont gardés.
        </p>
      </div>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          role="switch"
          className="toggle toggle-success"
          checked={open ?? false}
          disabled={open === undefined || update.isPending}
          onChange={(event) => update.mutate({ open: event.target.checked })}
        />
        {open ? 'Fermer le vote' : 'Ouvrir le vote'}
      </label>
    </div>
  )
}

// Freezes or unfreezes the osu! data now. It also freezes at its date: the
// switch follows.
function FreezeSwitch() {
  const queryClient = useQueryClient()
  const sync = useSyncStatus()
  const status = sync.status
  const pendingFinalSync = status?.frozen === true && !status.frozenAt
  // Re-read until the final sync is done.
  useEffect(() => {
    if (!pendingFinalSync) {
      return
    }
    const timer = setInterval(
      () => void queryClient.invalidateQueries({ queryKey: ['sync-status'] }),
      10_000,
    )
    return () => clearInterval(timer)
  }, [pendingFinalSync, queryClient])
  const update = useMutation({
    mutationFn: api.updateFreeze,
    onSuccess: (next) => {
      queryClient.setQueryData(['sync-status'], next)
      void queryClient.invalidateQueries({ queryKey: ['players'] })
      // Freezing opens the vote.
      void queryClient.invalidateQueries({ queryKey: ['vote-status'] })
      toast.success(next.frozen ? 'Données figées.' : 'Données dégelées.')
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <div className="well flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5">
      <div className="space-y-1">
        <p className="font-bold">
          Données osu!{' '}
          {status === undefined ? (
            '…'
          ) : status.frozen ? (
            <span className="text-error">figées</span>
          ) : (
            <span className="text-success">mises à jour</span>
          )}
        </p>
        <p className="text-sm text-ink-2">
          {pendingFinalSync
            ? 'Dernière synchro en cours…'
            : status?.frozenAt
              ? `Figées le ${formatDateTime(status.frozenAt)}.`
              : 'Synchro toutes les 6 h. Figer fait une dernière synchro, puis plus aucune mise à jour, et ouvre le vote.'}
        </p>
      </div>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          role="switch"
          className="toggle toggle-error"
          checked={status?.frozen ?? false}
          disabled={status === undefined || update.isPending}
          onChange={(event) => update.mutate({ frozen: event.target.checked })}
        />
        {status?.frozen ? 'Dégeler' : 'Figer maintenant'}
      </label>
    </div>
  )
}

// The dates the data freezes (and the vote opens) and the vote closes.
function ScheduleAdmin() {
  const queryClient = useQueryClient()
  const sync = useSyncStatus()
  const vote = useQuery({
    queryKey: ['vote-status'],
    queryFn: api.voteStatus,
  })
  const onError = (error: Error) => toast.error(error.message)
  const freeze = useMutation({
    mutationFn: (freezeAt: string | null) => api.updateFreeze({ freezeAt }),
    onSuccess: (next) => {
      queryClient.setQueryData(['sync-status'], next)
      void queryClient.invalidateQueries({ queryKey: ['vote-status'] })
      toast.success(
        next.freezeAt
          ? `Gel prévu le ${formatDateTime(next.freezeAt)}.`
          : 'Aucun gel prévu.',
      )
    },
    onError,
  })
  const close = useMutation({
    mutationFn: (closeAt: string | null) => api.updateVoteStatus({ closeAt }),
    onSuccess: (next) => {
      queryClient.setQueryData(['vote-status'], next)
      toast.success(
        next.closeAt
          ? `Fermeture du vote le ${formatDateTime(next.closeAt)}.`
          : 'Aucune fermeture prévue.',
      )
    },
    onError,
  })
  return (
    <div className="well grid gap-x-8 gap-y-6 p-5 lg:grid-cols-2">
      <DateSetting
        label="Gel des données osu!"
        help="Dernière synchro à cette date, puis plus aucune mise à jour. Ouvre aussi le vote."
        saved={sync.status?.freezeAt}
        pending={freeze.isPending}
        onSave={(date) => freeze.mutate(date)}
      />
      <DateSetting
        label="Fermeture du vote"
        help="Le vote se ferme tout seul à cette date."
        saved={vote.data?.closeAt}
        pending={close.isPending}
        onSave={(date) => close.mutate(date)}
      />
    </div>
  )
}

// One planned date: picked, then saved or cleared.
function DateSetting({
  label,
  help,
  saved,
  pending,
  onSave,
}: {
  label: string
  help: string
  // undefined while loading, null when no date is planned.
  saved: string | null | undefined
  pending: boolean
  onSave: (date: string | null) => void
}) {
  // The date being edited; undefined shows the saved one.
  const [draft, setDraft] = useState<Date | null | undefined>(undefined)
  const savedDate = saved ? new Date(saved) : null
  const shown = draft === undefined ? savedDate : draft
  const changed =
    draft !== undefined &&
    (draft?.getTime() ?? null) !== (savedDate?.getTime() ?? null)
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(shown ? shown.toISOString() : null)
        setDraft(undefined)
      }}
    >
      <p className="text-sm font-bold">{label}</p>
      <p className="text-sm text-ink-2">{help}</p>
      <div className="flex flex-wrap items-center gap-2">
        <DateTimePicker
          value={shown}
          onChange={setDraft}
          disabled={saved === undefined || pending}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!changed || pending}
        >
          Enregistrer
        </button>
        {shown && (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={pending}
            onClick={() => setDraft(null)}
          >
            Retirer la date
          </button>
        )}
      </div>
    </form>
  )
}

// Deletes every ballot, after a confirmation.
function ClearBallots({ total }: { total: number }) {
  const queryClient = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const clear = useMutation({
    mutationFn: api.clearBallots,
    onSuccess: ({ deleted }) => {
      dialog.current?.close()
      queryClient.invalidateQueries({ queryKey: ['ballots'] })
      queryClient.invalidateQueries({ queryKey: ['results'] })
      toast.success(`${deleted} bulletin(s) supprimé(s).`)
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <>
      <button
        className="btn btn-error btn-outline btn-sm"
        onClick={() => dialog.current?.showModal()}
      >
        <TrashIcon />
        Supprimer tous les bulletins
      </button>
      <dialog ref={dialog} className="modal" aria-labelledby="clear-title">
        <div className="modal-box space-y-4">
          <h2 id="clear-title" className="text-xl">
            Supprimer les {total} bulletins ?
          </h2>
          <p className="text-ink-2">
            Tous les votes seront définitivement effacés, ceux exclus compris.
            C’est irréversible.
          </p>
          <div className="modal-action">
            <form method="dialog">
              <button className="btn btn-ghost">Annuler</button>
            </form>
            <button
              className="btn btn-error"
              disabled={clear.isPending}
              onClick={() => clear.mutate()}
            >
              {clear.isPending ? 'Suppression…' : 'Tout supprimer'}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Annuler">Annuler</button>
        </form>
      </dialog>
    </>
  )
}

function BallotsAdmin() {
  const queryClient = useQueryClient()
  // Oldest first, 50 at a time as the list scrolls.
  const ballots = useInfiniteQuery({
    queryKey: ['ballots'],
    queryFn: ({ pageParam }) => api.ballots(pageParam),
    initialPageParam: 0,
    getNextPageParam: nextPageOffset,
  })
  const sentinel = useLoadMore(
    ballots.fetchNextPage,
    ballots.hasNextPage && !ballots.isFetchingNextPage,
  )
  const setExcluded = useMutation({
    mutationFn: ({ id, excluded }: { id: number; excluded: boolean }) =>
      api.setBallotExcluded(id, excluded),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ballots'] })
      queryClient.invalidateQueries({ queryKey: ['results'] })
    },
    onError: (error) => toast.error(error.message),
  })

  if (ballots.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (ballots.error) {
    return <p className="text-error">{ballots.error.message}</p>
  }
  const list = ballots.data.pages.flatMap((page) => page.items)
  const total = ballots.data.pages[0]?.total ?? 0

  if (list.length === 0) {
    return <p className="py-8 text-ink-3">Aucun bulletin pour l’instant.</p>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">
          <span className="font-bold text-ink">{total}</span> bulletin(s)
        </p>
        <ClearBallots total={total} />
      </div>
      <ol className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((ballot) => (
          <li
            key={ballot.id}
            className={cn(
              'rounded-box bg-paper-2 p-4',
              ballot.excluded && 'opacity-55',
            )}
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <a
                  href={`https://osu.ppy.sh/users/${ballot.voterId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 font-bold underline-offset-4 hover:underline"
                >
                  <CountryFlag countryCode={ballot.voterCountryCode} />
                  {ballot.voterUsername}
                </a>
                <span className="text-sm text-ink-3">
                  {formatDate(ballot.updatedAt)}
                </span>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  role="switch"
                  className="toggle toggle-sm toggle-primary"
                  checked={!ballot.excluded}
                  onChange={(event) =>
                    setExcluded.mutate({
                      id: ballot.id,
                      excluded: !event.target.checked,
                    })
                  }
                />
                {ballot.excluded ? 'Exclu' : 'Compté'}
              </label>
            </div>

            <ol className="mt-3">
              {[...ballot.entries]
                .sort((a, b) => b.points - a.points)
                .map((entry, index) => (
                  <li
                    key={entry.playerId}
                    className="flex items-baseline gap-2 border-b border-rule py-1.5 text-sm"
                  >
                    <span className="w-5 shrink-0 text-right text-ink-3">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {entry.username ?? `#${entry.playerId}`}
                    </span>
                    <span className="shrink-0 text-xs text-ink-3">
                      {entry.points} pts
                    </span>
                  </li>
                ))}
            </ol>
          </li>
        ))}
      </ol>
      {ballots.isFetchingNextPage && (
        <div className="skeleton mt-4 h-40 w-full" />
      )}
      <div ref={sentinel} className="h-px" aria-hidden />
    </div>
  )
}

// Badges of the year to show or hide, e.g. one awarded in 2026 for a
// tournament of late 2025.
function BadgesAdmin() {
  const queryClient = useQueryClient()
  const badges = useQuery({
    queryKey: ['badges', 'admin'],
    queryFn: api.adminBadges,
  })
  const setHidden = useMutation({
    mutationFn: ({ imageUrl, hidden }: { imageUrl: string; hidden: boolean }) =>
      api.setBadgeHidden(imageUrl, hidden),
    onSuccess: (updated) => {
      queryClient.setQueryData(['badges', 'admin'], updated)
      // The tournaments page's badges, and the players (list and pages)
      // carry their visible badges.
      queryClient.invalidateQueries({ queryKey: ['badges'], exact: true })
      queryClient.invalidateQueries({ queryKey: ['players'] })
    },
    onError: (error) => toast.error(error.message),
  })

  if (badges.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (badges.error) {
    return <p className="text-error">{badges.error.message}</p>
  }
  if (badges.data.length === 0) {
    return <p className="py-8 text-ink-3">Aucun badge obtenu en 2026.</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-ink-2">
        Un badge masqué n’apparaît plus nulle part sur le site, pour aucun de
        ses gagnants.
      </p>
      <ul className="border-t border-rule-2">
        {badges.data.map((badge) => (
          <BadgeAdminRow
            key={badge.imageUrl}
            badge={badge}
            onHiddenChange={(hidden) =>
              setHidden.mutate({ imageUrl: badge.imageUrl, hidden })
            }
          />
        ))}
      </ul>
    </div>
  )
}

function BadgeAdminRow({
  badge,
  onHiddenChange,
}: {
  badge: AdminBadge
  onHiddenChange: (hidden: boolean) => void
}) {
  return (
    <li
      className={cn(
        'flex flex-col gap-3 border-b border-rule py-3 sm:flex-row sm:items-center sm:gap-6',
        badge.hidden && 'opacity-55',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <img
          src={badge.imageUrl}
          alt=""
          width={86}
          height={40}
          className="h-10 w-[86px] shrink-0"
        />
        <div className="min-w-0">
          <p className="font-medium">{badge.description}</p>
          <p className="text-sm text-ink-3">
            Attribué le {formatDate(badge.awardedAt)} ·{' '}
            {badge.winners.map((winner, index) => (
              <span key={winner.id}>
                {index > 0 && ', '}
                <Link
                  to={`/players/${winner.id}`}
                  className="underline-offset-4 hover:underline"
                >
                  {winner.username}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </div>
      <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          role="switch"
          className="toggle toggle-sm toggle-primary"
          checked={!badge.hidden}
          onChange={(event) => onHiddenChange(!event.target.checked)}
        />
        {badge.hidden ? 'Masqué' : 'Affiché'}
      </label>
    </li>
  )
}
