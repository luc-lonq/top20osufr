import { TrashIcon } from '@phosphor-icons/react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmButton } from '@/components/confirm-button'
import { CountryFlag } from '@/components/country-flag'
import { Pagination } from '@/components/pagination'
import { api, PAGE_SIZE, type AdminBallot } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const onError = (error: Error) => toast.error(error.message)

function ClearBallots({ total }: { total: number }) {
  const queryClient = useQueryClient()
  const clear = useMutation({
    mutationFn: api.clearBallots,
    onSuccess: ({ deleted }) => {
      queryClient.invalidateQueries({ queryKey: ['ballots'] })
      queryClient.invalidateQueries({ queryKey: ['results'] })
      toast.success(`${deleted} bulletin(s) supprimé(s).`)
    },
    onError,
  })
  return (
    <ConfirmButton
      className="btn btn-error btn-outline btn-sm"
      disabled={clear.isPending}
      danger
      title={`Supprimer les ${total} bulletins ?`}
      description="Tous les votes seront définitivement effacés, ceux exclus compris. C’est irréversible."
      confirmLabel="Tout supprimer"
      onConfirm={() => clear.mutate()}
    >
      <TrashIcon />
      {clear.isPending ? 'Suppression…' : 'Supprimer tous les bulletins'}
    </ConfirmButton>
  )
}

export function BallotsAdmin() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(0)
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
    onError,
  })

  if (ballots.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (ballots.error) {
    return <p className="text-error">{ballots.error.message}</p>
  }
  const { items: list, total } = ballots.data
  const pagination = (label: string) => (
    <Pagination
      page={page}
      total={total}
      label={label}
      onChange={(next) => {
        setPage(next)
        window.scrollTo({ top: 0 })
      }}
    />
  )

  if (total === 0) {
    return <p className="py-8 text-ink-2">Aucun bulletin pour l’instant.</p>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-2">
          <span className="font-bold text-ink">{total}</span> bulletin(s)
        </p>
        {pagination('Pages de bulletins')}
        <ClearBallots total={total} />
      </div>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] items-start gap-3">
        {list.map((ballot) => (
          <BallotCard
            key={ballot.id}
            ballot={ballot}
            onExcludedChange={(excluded) =>
              setExcluded.mutate({ id: ballot.id, excluded })
            }
          />
        ))}
      </ol>
      {pagination('Pages de bulletins, bas de liste')}
    </div>
  )
}

function BallotCard({
  ballot,
  onExcludedChange,
}: {
  ballot: AdminBallot
  onExcludedChange: (excluded: boolean) => void
}) {
  return (
    <li
      className={cn(
        'rounded-box p-4',
        ballot.excluded ? 'border border-dashed border-rule-2' : 'bg-paper-2',
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base">
          <a
            href={`https://osu.ppy.sh/users/${ballot.voterId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
          >
            <CountryFlag countryCode={ballot.voterCountryCode} />
            {ballot.voterUsername}
            <span className="sr-only">(page osu!, nouvel onglet)</span>
          </a>
        </h2>
        <span className="shrink-0 text-xs text-ink-2">
          {formatDate(ballot.updatedAt)}
        </span>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          role="switch"
          className="toggle toggle-sm toggle-primary"
          checked={!ballot.excluded}
          onChange={(event) => onExcludedChange(!event.target.checked)}
        />
        {ballot.excluded
          ? 'Exclu du résultat'
          : ballot.complete
            ? 'Compté dans le résultat'
            : 'Compté une fois complet'}
      </label>
      {!ballot.complete && (
        <p className="mt-1 text-sm font-bold text-signal-text">
          Incomplet : {ballot.entries.length} joueur(s) sur 20
        </p>
      )}
      <ol className={cn('mt-2', ballot.excluded && 'text-ink-3')}>
        {[...ballot.entries]
          .sort((a, b) => b.points - a.points)
          .map((entry, index) => (
            <li
              key={entry.playerId}
              className="flex items-baseline gap-2 border-t border-rule py-0.5 text-sm"
            >
              <span aria-hidden className="w-7 shrink-0 text-right text-ink-2">
                #{index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">
                {entry.username ?? `Joueur ${entry.playerId}`}
              </span>
              <span className="shrink-0 text-xs text-ink-2">
                {entry.points} {entry.points > 1 ? 'pts' : 'pt'}
              </span>
            </li>
          ))}
      </ol>
    </li>
  )
}
