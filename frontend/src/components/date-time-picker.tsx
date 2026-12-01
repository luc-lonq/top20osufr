import { CalendarBlankIcon } from '@phosphor-icons/react'
import { useId } from 'react'
import { DayPicker } from 'react-day-picker'
import { fr } from 'react-day-picker/locale'
import { fromParisTime, toParisTime } from '@/lib/paris-time'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)
const pad = (n: number) => String(n).padStart(2, '0')

// A date and time in French time (Europe/Paris), whatever the browser's
// time zone: daisyUI's react-day-picker calendar in a popover for the day,
// two selects for the time. null: no date.
export function DateTimePicker({
  value,
  onChange,
  disabled,
}: {
  value: Date | null
  onChange: (value: Date | null) => void
  disabled?: boolean
}) {
  // useId gives «r1»-like ids, not valid in an anchor name.
  const id = `dtp-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const parts = value ? toParisTime(value) : null
  // The calendar works on local dates: this one only stands for the day.
  const day = parts ? new Date(parts.year, parts.month, parts.day) : undefined

  const set = (changes: Partial<NonNullable<typeof parts>>) => {
    if (!parts) {
      return
    }
    const next = { ...parts, ...changes }
    onChange(
      fromParisTime(next.year, next.month, next.day, next.hour, next.minute),
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        popoverTarget={id}
        className="input w-48 cursor-pointer bg-paper"
        style={{ anchorName: `--${id}` } as React.CSSProperties}
        disabled={disabled}
      >
        <CalendarBlankIcon className="size-4 shrink-0 text-ink-3" />
        {day
          ? day.toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })
          : 'Aucune date'}
      </button>
      <div
        popover="auto"
        id={id}
        className="dropdown mt-1 rounded-box shadow-lg"
        style={{ positionAnchor: `--${id}` } as React.CSSProperties}
      >
        <DayPicker
          // Remounted on another month, so it opens on the chosen date's
          // month (defaultMonth only counts at mount).
          key={day ? `${day.getFullYear()}-${day.getMonth()}` : 'none'}
          className="react-day-picker"
          mode="single"
          locale={fr}
          selected={day}
          defaultMonth={day}
          onSelect={(picked) => {
            if (!picked) {
              return
            }
            onChange(
              fromParisTime(
                picked.getFullYear(),
                picked.getMonth(),
                picked.getDate(),
                parts?.hour ?? 0,
                parts?.minute ?? 0,
              ),
            )
            document.getElementById(id)?.hidePopover()
          }}
        />
      </div>
      <div className="flex items-center gap-1">
        <select
          aria-label="Heure"
          className="select w-20 bg-paper"
          value={parts?.hour ?? 0}
          disabled={disabled || !parts}
          onChange={(event) => set({ hour: Number(event.target.value) })}
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {pad(h)} h
            </option>
          ))}
        </select>
        <select
          aria-label="Minutes"
          className="select w-20 bg-paper"
          // Minutes set elsewhere show the 5-minute step below them.
          value={(parts?.minute ?? 0) - ((parts?.minute ?? 0) % 5)}
          disabled={disabled || !parts}
          onChange={(event) => set({ minute: Number(event.target.value) })}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {pad(m)}
            </option>
          ))}
        </select>
        <span className="text-sm text-ink-3">heure de France</span>
      </div>
    </div>
  )
}
