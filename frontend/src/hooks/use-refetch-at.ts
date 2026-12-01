import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

// Re-reads the given queries just after `at` (an ISO date), so a state that
// changes at that date on the server (a freeze, a vote closing) shows
// without a reload.
export function useRefetchAt(at: string | null | undefined, keys: string[]) {
  const queryClient = useQueryClient()
  const keyList = keys.join('|')
  useEffect(() => {
    if (!at) {
      return
    }
    const delay = new Date(at).getTime() - Date.now()
    // Past dates are already applied; setTimeout caps at about 24 days.
    if (delay < 0 || delay > 2 ** 31 - 1) {
      return
    }
    const timer = setTimeout(() => {
      for (const key of keyList.split('|')) {
        void queryClient.invalidateQueries({ queryKey: [key] })
      }
    }, delay + 1000)
    return () => clearTimeout(timer)
  }, [at, keyList, queryClient])
}
