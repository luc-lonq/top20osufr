import { TrashIcon } from '@phosphor-icons/react'
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { useLoadMore } from '@/hooks/use-load-more'
import { useSyncStatus } from '@/hooks/use-sync-status'
import { api, nextPageOffset, type Player } from '@/lib/api'
import { formatNumber, formatRank } from '@/lib/format'
import { cn } from '@/lib/utils'

// Mirrors the backend rule, to highlight low playcounts.
const MIN_CANDIDATE_YEAR_PLAYCOUNT = 5000

export function PlayersAdmin() {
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
