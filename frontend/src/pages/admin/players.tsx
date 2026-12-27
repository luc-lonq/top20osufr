import { MinusIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ConfirmButton } from '@/components/confirm-button'
import { CountryFlag } from '@/components/country-flag'
import { Pagination } from '@/components/pagination'
import { PlayerAvatar } from '@/components/player-avatar'
import { SearchField } from '@/components/search-field'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useSyncStatus } from '@/hooks/use-sync-status'
import { api, PAGE_SIZE, type Player } from '@/lib/api'
import { formatNumber, formatRank } from '@/lib/format'
import { cn } from '@/lib/utils'

const MIN_CANDIDATE_YEAR_PLAYCOUNT = 5000

const onError = (error: Error) => toast.error(error.message)

const NARROW = '(width < 48rem)'

function subscribeToWidth(onChange: () => void) {
  const query = matchMedia(NARROW)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export function PlayersAdmin() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const query = useDebouncedValue(search.trim())
  const players = useQuery({
    queryKey: ['players', 'admin', page, query],
    queryFn: () => api.players(page * PAGE_SIZE, { search: query }),
    placeholderData: keepPreviousData,
  })
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['players'] })
  const total = players.data?.total
  const narrow = useSyncExternalStore(
    subscribeToWidth,
    () => matchMedia(NARROW).matches,
  )
  const pagination = (label: string) =>
    players.data && (
      <Pagination
        page={page}
        total={players.data.total}
        label={label}
        onChange={(next) => {
          setPage(next)
          window.scrollTo({ top: 0 })
        }}
      />
    )

  return (
    <div className="space-y-6">
      <PlayerTools onChanged={invalidate} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchField
            value={search}
            onChange={(value) => {
              setSearch(value)
              setPage(0)
            }}
            placeholder="Rechercher un joueur"
            label="Rechercher un joueur"
          />
          <p role="status" className="text-sm text-ink-2">
            {total === undefined
              ? ''
              : `${formatNumber(total)} joueur${total > 1 ? 's' : ''}`}
          </p>
        </div>
        {pagination('Pages de joueurs')}
      </div>

      {players.error && <p className="text-error">{players.error.message}</p>}

      {narrow ? (
        <ul aria-label="Liste des joueurs" className="space-y-2">
          {players.isPending && (
            <li className="skeleton h-40 w-full" aria-hidden />
          )}
          {total === 0 && (
            <li className="py-6 text-ink-2">Aucun joueur trouvé.</li>
          )}
          {players.data?.items.map((player) => (
            <PlayerAdminCard
              key={player.id}
              player={player}
              onChanged={invalidate}
            />
          ))}
        </ul>
      ) : (
        <div
          role="region"
          aria-label="Liste des joueurs"
          tabIndex={0}
          className="overflow-x-auto"
        >
          <table className="table table-sm">
            <thead>
              <tr className="text-ink-2">
                <th scope="col">Joueur</th>
                <th scope="col" className="text-right">
                  Rang global
                </th>
                <th scope="col" className="text-right">
                  Playcount 2026
                </th>
                <th scope="col">Statut</th>
                <th scope="col">Éligible</th>
                <th scope="col">Note admin</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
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
              {total === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-ink-2">
                    Aucun joueur trouvé.
                  </td>
                </tr>
              )}
              {players.data?.items.map((player) => (
                <PlayerAdminRow
                  key={player.id}
                  player={player}
                  onChanged={invalidate}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination('Pages de joueurs, bas de liste')}
    </div>
  )
}

function PlayerTools({ onChanged }: { onChanged: () => void }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState('')
  const [importCount, setImportCount] = useState(100)
  const sync = useSyncStatus()

  const add = useMutation({
    mutationFn: () => api.addPlayer(user),
    onSuccess: (player) => {
      toast.success(`${player.username} ajouté`)
      setUser('')
      onChanged()
    },
    onError,
  })
  const importPlayers = useMutation({
    mutationFn: () => api.importPlayers(importCount),
    onSuccess: (imported) => {
      toast.success(`${imported.length} joueurs importés`)
      onChanged()
    },
    onError,
  })
  const refresh = useMutation({
    mutationFn: api.refreshPlayers,
    onSuccess: () => {
      toast.success('Stats mises à jour')
      onChanged()
      void queryClient.invalidateQueries({ queryKey: ['sync-status'] })
    },
    onError,
  })

  return (
    <div className="space-y-2">
      <div className="well flex flex-wrap items-end gap-x-10 gap-y-4 p-4">
        <form
          className="w-full space-y-1 sm:w-auto"
          onSubmit={(event) => {
            event.preventDefault()
            add.mutate()
          }}
        >
          <label htmlFor="add-player" className="block text-sm font-bold">
            Ajouter un joueur (Pseudo ou ID osu!)
          </label>
          <div className="flex gap-2">
            <input
              id="add-player"
              className="input w-full min-w-0 bg-paper sm:w-56"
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
          </div>
        </form>
        <form
          className="space-y-1"
          onSubmit={(event) => {
            event.preventDefault()
            importPlayers.mutate()
          }}
        >
          <label htmlFor="import-count" className="block text-sm font-bold">
            Importer le classement FR (1 à 500)
          </label>
          <div className="flex gap-2">
            <input
              id="import-count"
              className="input w-24 bg-paper"
              type="number"
              min={1}
              max={500}
              value={importCount}
              onChange={(event) => setImportCount(Number(event.target.value))}
            />
            <button
              className="btn btn-primary"
              type="submit"
              disabled={sync.frozen || importPlayers.isPending}
            >
              {importPlayers.isPending ? 'Import…' : 'Importer le top'}
            </button>
          </div>
        </form>
        <button
          type="button"
          className="btn btn-outline ml-auto bg-paper"
          disabled={sync.frozen || refresh.isPending}
          onClick={() => refresh.mutate()}
        >
          {refresh.isPending ? 'Mise à jour…' : 'Rafraîchir tous les joueurs'}
        </button>
      </div>
      {sync.frozen && (
        <p className="text-sm text-ink-2">
          Données figées pour le vote : ajout, import et mise à jour désactivés.
        </p>
      )}
    </div>
  )
}

interface PlayerAdminProps {
  player: Player
  onChanged: () => void
}

function usePlayerAdmin({ player, onChanged }: PlayerAdminProps) {
  const [note, setNote] = useState(player.adminNote)
  const update = useMutation({
    mutationFn: (changes: { eligible?: boolean | null; adminNote?: string }) =>
      api.updatePlayer(player.id, changes),
    onSuccess: onChanged,
    onError,
  })
  const remove = useMutation({
    mutationFn: () => api.deletePlayer(player.id),
    onSuccess: onChanged,
    onError,
  })

  return {
    player,
    note,
    setNote,
    update,
    remove,
    lowPlayCount: player.yearPlayCount < MIN_CANDIDATE_YEAR_PLAYCOUNT,
  }
}

type PlayerAdmin = ReturnType<typeof usePlayerAdmin>

function PlayerName({ player }: { player: Player }) {
  return (
    <Link
      to={`/players/${player.id}`}
      className="flex min-w-0 items-center gap-2 font-bold whitespace-nowrap underline-offset-4 hover:underline"
      title={player.username}
    >
      <PlayerAvatar
        username={player.username}
        avatarUrl={player.avatarUrl}
        className="size-7 max-md:size-9"
      />
      <CountryFlag countryCode={player.countryCode} />{' '}
      <span className="min-w-0 truncate">{player.username}</span>
    </Link>
  )
}

function EligibleSwitch({ player, update }: PlayerAdmin) {
  return (
    <input
      type="checkbox"
      role="switch"
      aria-label={`${player.username} éligible`}
      className="toggle toggle-sm toggle-primary"
      checked={player.eligible}
      disabled={update.isPending}
      onChange={(event) => update.mutate({ eligible: event.target.checked })}
    />
  )
}

function EligibilityMode({ player, update }: PlayerAdmin) {
  return player.eligibilityOverridden ? (
    <button
      type="button"
      className="btn btn-link btn-xs px-0 text-link"
      aria-label={`Manuel, revenir en auto pour ${player.username}`}
      title="Revenir à la règle des 5 000 playcount"
      disabled={update.isPending}
      onClick={() => update.mutate({ eligible: null })}
    >
      Manuel, revenir en auto
    </button>
  ) : (
    <span className="text-xs text-ink-2">Auto</span>
  )
}

function NoteInput({ player, note, setNote, update }: PlayerAdmin) {
  return (
    <input
      className="input input-sm w-full min-w-52 bg-paper max-md:min-h-11 max-md:min-w-0"
      aria-label={`Note admin pour ${player.username}`}
      placeholder="Raison, ex. restricted 6 mois"
      value={note}
      onChange={(event) => setNote(event.target.value)}
      onBlur={() => {
        if (note !== player.adminNote) {
          update.mutate({ adminNote: note })
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur()
        }
      }}
    />
  )
}

function RemoveButton({
  player,
  remove,
  className,
  children,
}: PlayerAdmin & { className: string; children: React.ReactNode }) {
  return (
    <ConfirmButton
      className={className}
      label={`Retirer le joueur ${player.username}`}
      disabled={remove.isPending}
      danger
      title={`Retirer ${player.username} ?`}
      description="Le joueur sera retiré de la liste."
      confirmLabel="Retirer le joueur"
      onConfirm={() => remove.mutate()}
    >
      {children}
    </ConfirmButton>
  )
}

function PlayerAdminRow(props: PlayerAdminProps) {
  const admin = usePlayerAdmin(props)
  const { player, lowPlayCount } = admin

  return (
    <tr className="hover:bg-paper-2">
      <th scope="row">
        <PlayerName player={player} />
      </th>
      <td className="text-right">{formatRank(player.globalRank)}</td>
      <td
        className={cn(
          'text-right',
          lowPlayCount && 'font-bold text-signal-text',
        )}
      >
        {formatNumber(player.yearPlayCount)}
      </td>
      <td className="max-w-56">
        {player.votable ? (
          'Votable'
        ) : (
          <span className="font-bold text-signal-text">
            {player.ineligibilityReasons.join(', ')}
          </span>
        )}
      </td>
      <td>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <EligibleSwitch {...admin} />
          <EligibilityMode {...admin} />
        </div>
      </td>
      <td>
        <NoteInput {...admin} />
      </td>
      <td>
        <RemoveButton {...admin} className="btn btn-ghost btn-sm btn-square">
          <TrashIcon />
        </RemoveButton>
      </td>
    </tr>
  )
}

function PlayerAdminCard(props: PlayerAdminProps) {
  const admin = usePlayerAdmin(props)
  const { player, lowPlayCount } = admin

  return (
    <li className="rounded-2xl border border-rule-2 bg-paper-2 px-3.5 pt-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <PlayerName player={player} />
        </div>
        <label className="flex min-h-11 shrink-0 items-center gap-2 text-sm">
          Éligible
          <EligibleSwitch {...admin} />
        </label>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-2">
        <div>
          <dt className="text-xs text-ink-2">Rang global</dt>
          <dd className="text-lg font-bold">{formatRank(player.globalRank)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-2">Playcount 2026</dt>
          <dd
            className={cn(
              'text-lg font-bold',
              lowPlayCount && 'text-signal-text',
            )}
          >
            {formatNumber(player.yearPlayCount)}
          </dd>
        </div>
      </dl>
      {!player.votable && (
        <p className="mt-2 text-sm font-semibold text-signal-text">
          {player.ineligibilityReasons.join(', ')}
        </p>
      )}
      <details className="group mt-2 border-t border-rule">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm text-ink-2 [&::-webkit-details-marker]:hidden">
          Note et actions
          <PlusIcon aria-hidden className="group-open:hidden" />
          <MinusIcon aria-hidden className="hidden group-open:block" />
        </summary>
        <div className="space-y-3 pb-3.5">
          <NoteInput {...admin} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <RemoveButton
              {...admin}
              className="btn btn-outline min-h-11 px-4 text-signal-text"
            >
              Retirer le joueur
            </RemoveButton>
            <EligibilityMode {...admin} />
          </div>
        </div>
      </details>
    </li>
  )
}
