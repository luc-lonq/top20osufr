import { useEffect, useState } from 'react'

// `value`, once it stopped changing for `delayMs`: a search box queries the
// API when the typing pauses, not on every key.
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}
