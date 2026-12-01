import { MagnifyingGlassIcon } from '@phosphor-icons/react'

// A daisyUI search input with its icon. The page debounces the value.
export function SearchField({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  // For screen readers: the placeholder is not a label.
  label: string
}) {
  return (
    <label className="input w-full bg-paper sm:w-80">
      <MagnifyingGlassIcon className="size-4 shrink-0 text-ink-3" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
