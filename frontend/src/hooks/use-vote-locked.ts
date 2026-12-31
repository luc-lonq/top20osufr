import { useQuery } from '@tanstack/react-query'
import { useRefetchAt } from '@/hooks/use-refetch-at'
import { useSession } from '@/hooks/use-session'
import { api } from '@/lib/api'

export function useVoteLocked() {
  const { data: user } = useSession()
  const { data: status } = useQuery({
    queryKey: ['vote-status'],
    queryFn: api.voteStatus,
  })
  useRefetchAt(status?.openAt, ['vote-status'])
  useRefetchAt(status?.closeAt, ['vote-status'])
  return status?.open === false && !user?.isAdmin
}
