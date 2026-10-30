import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

// The osu! data's age, as one line: when it was synced, or that it froze.
export function useSyncStatus() {
  const { data } = useQuery({
    queryKey: ['sync-status'],
    queryFn: api.syncStatus,
  })
  const frozen = data?.frozen ?? false
  let label: string | null = null
  if (data?.frozenAt) {
    label = `Données osu! figées le ${formatDateTime(data.frozenAt)} pour le vote.`
  } else if (data?.lastSyncAt) {
    label = `Données osu! mises à jour le ${formatDateTime(data.lastSyncAt)}.`
  }
  return { status: data, frozen, label }
}
