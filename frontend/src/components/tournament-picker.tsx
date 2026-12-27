import { CaretDownIcon } from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface PickerGroup {
  label: string
  items: { slug: string; name: string }[]
}

export function TournamentPicker({
  groups,
  selected,
  onSelect,
  className,
}: {
  groups: PickerGroup[]
  selected: string
  onSelect: (slug: string) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const items = groups.flatMap((group) => group.items)
  const current = items.find((item) => item.slug === selected)

  useEffect(() => {
    if (!open) {
      return
    }
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <div
      ref={root}
      className={cn('relative', className)}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          trigger.current?.focus()
        }
      }}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOpen(false)
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        className={cn(
          'flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-rule-2 bg-paper-2 py-2 pr-4 pl-4 text-left font-medium transition-colors',
          open && 'border-signal',
        )}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="sr-only">Choisir un tournoi, actuel : </span>
        <span className="min-w-0">{current?.name}</span>
        <CaretDownIcon
          aria-hidden
          className={cn(
            'size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-300',
            open && 'rotate-180',
          )}
        />
      </button>

      <div
        id={id}
        className={cn(
          'verre bg-paper-2/78 contrast-more:bg-paper-2 [@media(prefers-reduced-transparency:reduce)]:bg-paper-2 absolute inset-x-0 top-full z-30 mt-2 origin-top space-y-2 rounded-2xl border border-rule-2 p-2 shadow-xl motion-safe:transition-all motion-safe:duration-200',
          open
            ? 'visible opacity-100 motion-safe:ease-[cubic-bezier(0.2,0.9,0.3,1.3)]'
            : 'invisible -translate-y-2 scale-95 opacity-0',
        )}
      >
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label}>
            <p className="px-3 py-1 text-xs text-ink-2" aria-hidden>
              {group.label}
            </p>
            <ul>
              {group.items.map((item) => {
                const active = item.slug === selected
                return (
                  <li
                    key={item.slug}
                    className={cn(open && 'tournoi-entree')}
                    style={{
                      animationDelay: `${60 + items.indexOf(item) * 35}ms`,
                    }}
                  >
                    <button
                      type="button"
                      aria-current={active || undefined}
                      className={cn(
                        'flex min-h-11 w-full flex-col justify-center rounded-xl px-3 py-2 text-left font-medium transition-colors hover:bg-ink/10 active:bg-ink/15',
                        active ? 'bg-ink/10 text-ink' : 'text-ink-2',
                      )}
                      onClick={() => {
                        onSelect(item.slug)
                        setOpen(false)
                        trigger.current?.focus()
                      }}
                    >
                      {item.name}
                      {active && (
                        <span
                          className="mt-1.5 flex h-1 w-10 overflow-hidden rounded-full"
                          aria-hidden
                        >
                          <span className="flex-1 bg-flag-blue" />
                          <span className="flex-1 bg-flag-white" />
                          <span className="flex-1 bg-flag-red" />
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
