import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { PAGE_SIZE } from '@/lib/api'
import { cn } from '@/lib/utils'

// Page buttons for a list of `total` rows; `page` counts from 0.
export function Pagination({
  page,
  total,
  onChange,
}: {
  page: number
  total: number
  onChange: (page: number) => void
}) {
  const count = Math.ceil(total / PAGE_SIZE)
  // Rows deleted meanwhile: back to the last page that still exists.
  useEffect(() => {
    if (count > 0 && page >= count) {
      onChange(count - 1)
    }
  }, [count, page, onChange])

  if (count <= 1) {
    return null
  }
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-center gap-1 tabular-nums"
    >
      <button
        className="btn btn-ghost btn-sm btn-square"
        aria-label="Page précédente"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
      >
        <CaretLeftIcon />
      </button>
      {pageNumbers(page, count).map((shown, index) =>
        shown === null ? (
          <span key={`gap-${index}`} className="px-1 text-ink-3" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={shown}
            className={cn(
              'btn btn-sm min-w-8 px-2',
              shown === page ? 'btn-primary' : 'btn-ghost',
            )}
            aria-current={shown === page ? 'page' : undefined}
            onClick={() => onChange(shown)}
          >
            {shown + 1}
          </button>
        ),
      )}
      <button
        className="btn btn-ghost btn-sm btn-square"
        aria-label="Page suivante"
        disabled={page >= count - 1}
        onClick={() => onChange(page + 1)}
      >
        <CaretRightIcon />
      </button>
    </nav>
  )
}

// The first page, the last, the current one and its neighbours; null
// where pages are left out.
function pageNumbers(page: number, count: number): (number | null)[] {
  const shown = [0, page - 1, page, page + 1, count - 1]
    .filter((p, i, all) => p >= 0 && p < count && all.indexOf(p) === i)
    .sort((a, b) => a - b)
  return shown.flatMap((p, i) => {
    const step = i === 0 ? 1 : p - shown[i - 1]
    // A single page left out is shown rather than "…".
    return step === 1 ? [p] : step === 2 ? [p - 1, p] : [null, p]
  })
}
