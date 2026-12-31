import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ConfirmButton } from '@/components/confirm-button'
import { DateTimePicker } from '@/components/date-time-picker'
import { useRefetchAt } from '@/hooks/use-refetch-at'
import { useSyncStatus } from '@/hooks/use-sync-status'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export function ScheduleAdmin() {
  return (
    <div className="well grid lg:grid-cols-2 lg:divide-x lg:divide-rule-2 max-lg:divide-y max-lg:divide-rule-2">
      <DataSettings />
      <VoteSettings />
    </div>
  )
}

const onError = (error: Error) => toast.error(error.message)

function DataSettings() {
  const queryClient = useQueryClient()
  const sync = useSyncStatus()
  const status = sync.status
  const pendingFinalSync = status?.frozen === true && !status.frozenAt
  useRefetchAt(status?.freezeAt, ['sync-status'])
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

  const toggle = useMutation({
    mutationFn: api.updateFreeze,
    onSuccess: (next) => {
      queryClient.setQueryData(['sync-status'], next)
      void queryClient.invalidateQueries({ queryKey: ['players'] })
      toast.success(next.frozen ? 'Données figées.' : 'Données dégelées.')
    },
    onError,
  })
  const schedule = useMutation({
    mutationFn: (freezeAt: string | null) => api.updateFreeze({ freezeAt }),
    onSuccess: (next) => {
      queryClient.setQueryData(['sync-status'], next)
      toast.success(
        next.freezeAt
          ? `Gel prévu le ${formatDateTime(next.freezeAt)}.`
          : 'Aucun gel prévu.',
      )
    },
    onError,
  })
  const frozen = status?.frozen ?? false

  return (
    <Setting
      title="Données osu!"
      state={status === undefined ? '…' : frozen ? 'Figées' : 'Mises à jour'}
      stateClass={frozen ? 'text-error' : 'text-success'}
      detail={
        pendingFinalSync
          ? 'Dernière synchro en cours…'
          : status?.frozenAt
            ? `Figées le ${formatDateTime(status.frozenAt)}.`
            : 'Synchro automatique toutes les 6 h.'
      }
      action={
        <ConfirmButton
          className="btn btn-outline bg-paper"
          disabled={status === undefined || toggle.isPending}
          title={frozen ? 'Dégeler les données ?' : 'Figer les données ?'}
          description={
            frozen
              ? 'Les stats osu! recommenceront à être mises à jour.'
              : 'Les stats osu! ne seront plus mises à jour.'
          }
          confirmLabel={frozen ? 'Dégeler' : 'Figer maintenant'}
          onConfirm={() => toggle.mutate({ frozen: !frozen })}
        >
          {frozen ? 'Dégeler' : 'Figer maintenant'}
        </ConfirmButton>
      }
    >
      <DateSetting
        label="Gel des données"
        saved={status?.freezeAt}
        pending={schedule.isPending}
        onSave={(date) => schedule.mutate(date)}
      />
    </Setting>
  )
}

function VoteSettings() {
  const queryClient = useQueryClient()
  const vote = useQuery({
    queryKey: ['vote-status'],
    queryFn: api.voteStatus,
  })
  useRefetchAt(vote.data?.openAt, ['vote-status'])
  useRefetchAt(vote.data?.closeAt, ['vote-status'])
  const toggle = useMutation({
    mutationFn: api.updateVoteStatus,
    onSuccess: (next) => {
      queryClient.setQueryData(['vote-status'], next)
      toast.success(next.open ? 'Vote ouvert.' : 'Vote fermé.')
    },
    onError,
  })
  const schedule = useMutation({
    mutationFn: api.updateVoteStatus,
    onSuccess: (next, update) => {
      queryClient.setQueryData(['vote-status'], next)
      toast.success(
        'openAt' in update
          ? next.openAt
            ? `Ouverture du vote le ${formatDateTime(next.openAt)}.`
            : 'Aucune ouverture prévue.'
          : next.closeAt
            ? `Fermeture du vote le ${formatDateTime(next.closeAt)}.`
            : 'Aucune fermeture prévue.',
      )
    },
    onError,
  })
  const open = vote.data?.open
  const openAt = vote.data?.openAt
  const closeAt = vote.data?.closeAt

  return (
    <Setting
      title="Vote"
      state={open === undefined ? '…' : open ? 'Ouvert' : 'Fermé'}
      stateClass={open ? 'text-success' : 'text-error'}
      detail={[
        // Only an opening still to come is worth showing.
        !open && openAt && `Ouverture prévue le ${formatDateTime(openAt)}.`,
        closeAt
          ? `Fermeture prévue le ${formatDateTime(closeAt)}.`
          : 'Aucune fermeture prévue.',
      ]
        .filter(Boolean)
        .join(' ')}
      action={
        <ConfirmButton
          className="btn btn-outline bg-paper"
          disabled={open === undefined || toggle.isPending}
          title={open ? 'Fermer le vote ?' : 'Ouvrir le vote ?'}
          description={
            open
              ? 'Plus aucun bulletin ne pourra être envoyé ni modifié.'
              : 'Les votants pourront envoyer leur bulletin.'
          }
          confirmLabel={open ? 'Fermer le vote' : 'Ouvrir le vote'}
          onConfirm={() => toggle.mutate({ open: !open })}
        >
          {open ? 'Fermer le vote' : 'Ouvrir le vote'}
        </ConfirmButton>
      }
    >
      <DateSetting
        label="Ouverture du vote"
        saved={openAt}
        pending={schedule.isPending}
        onSave={(date) => schedule.mutate({ openAt: date })}
      />
      <DateSetting
        label="Clôture du vote"
        saved={closeAt}
        pending={schedule.isPending}
        onSave={(date) => schedule.mutate({ closeAt: date })}
      />
    </Setting>
  )
}

function Setting({
  title,
  state,
  stateClass,
  detail,
  action,
  children,
}: {
  title: string
  state: string
  stateClass: string
  detail: string
  action: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg">
            {title}{' '}
            <span className={cn('ml-1 font-sans text-base font-bold', stateClass)}>
              {state}
            </span>
          </h2>
          <p className="text-sm text-ink-2">{detail}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function DateSetting({
  label,
  saved,
  pending,
  onSave,
}: {
  label: string
  saved: string | null | undefined
  pending: boolean
  onSave: (date: string | null) => void
}) {
  const [draft, setDraft] = useState<Date | null | undefined>(undefined)
  const savedDate = saved ? new Date(saved) : null
  const shown = draft === undefined ? savedDate : draft
  const changed =
    draft !== undefined &&
    (draft?.getTime() ?? null) !== (savedDate?.getTime() ?? null)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSave(shown ? shown.toISOString() : null)
        setDraft(undefined)
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-bold">{label}</legend>
        <DateTimePicker
          value={shown}
          onChange={setDraft}
          disabled={saved === undefined || pending}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!changed || pending}
          >
            Enregistrer la date
          </button>
          {shown && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={pending}
              onClick={() => setDraft(null)}
            >
              Retirer la date
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}
