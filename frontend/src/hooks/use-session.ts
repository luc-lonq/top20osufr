import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'

// The logged-in osu! user, or null when logged out.
export function useSession() {
  return useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      try {
        return await api.me()
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null
        }
        throw error
      }
    },
    staleTime: Infinity,
  })
}
