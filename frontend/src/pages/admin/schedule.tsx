import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { DateTimePicker } from '@/components/date-time-picker'
import { useRefetchAt } from '@/hooks/use-refetch-at'
import { useSyncStatus } from '@/hooks/use-sync-status'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

// Opens or closes the vote now. It also opens at the data freeze and
// closes at its close date: the switch follows.
export function VoteSwitch() {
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
export function FreezeSwitch() {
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
          Data{' '}
          {status === undefined ? (
            '…'
          ) : status.frozen ? (
            <span className="text-error">freeze</span>
          ) : (
            <span className="text-success">mises à jour</span>
          )}
        </p>
        <p className="text-sm text-ink-2">
          {pendingFinalSync
            ? 'Dernière synchro en cours…'
            : status?.frozenAt
              ? `Figées le ${formatDateTime(status.frozenAt)}.`
              : ''}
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
export function ScheduleAdmin() {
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
        label="Freeze de la data + Ouverture du vote"
        saved={sync.status?.freezeAt}
        pending={freeze.isPending}
        onSave={(date) => freeze.mutate(date)}
      />
      <DateSetting
        label="Clôture du vote"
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
  saved,
  pending,
  onSave,
}: {
  label: string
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
