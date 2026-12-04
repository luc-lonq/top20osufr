import { TrashIcon } from '@phosphor-icons/react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { CountryFlag } from '@/components/country-flag'
import { Pagination } from '@/components/pagination'
import { api, PAGE_SIZE } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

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

export function BallotsAdmin() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(0)
  // Oldest first.
  const ballots = useQuery({
    queryKey: ['ballots', page],
    queryFn: () => api.ballots(page * PAGE_SIZE),
    placeholderData: keepPreviousData,
  })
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
  const { items: list, total } = ballots.data
  const pagination = (
    <Pagination
      page={page}
      total={total}
      onChange={(next) => {
        setPage(next)
        window.scrollTo({ top: 0 })
      }}
    />
  )

  if (total === 0) {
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
      {pagination}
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
      {pagination}
    </div>
  )
}
