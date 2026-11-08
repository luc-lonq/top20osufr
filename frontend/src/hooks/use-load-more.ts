import { useEffect, useRef } from 'react'

// Calls `loadMore` when the returned element (put at the end of a list)
// comes near the screen. `enabled` is false while a page loads or when
// there is nothing left, so each page is asked once.
export function useLoadMore<T extends Element = HTMLDivElement>(
  loadMore: () => void,
  enabled: boolean,
) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const element = ref.current
    if (!element || !enabled) {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore()
        }
      },
      // A bit before the end, so the next page is often there in time.
      { rootMargin: '600px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [enabled, loadMore])
  return ref
}
