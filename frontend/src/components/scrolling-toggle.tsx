import { CheckIcon } from '@phosphor-icons/react'
import { useTitleScrolling } from '@/hooks/use-title-scrolling'

export function ScrollingToggle() {
  const [enabled, setEnabled] = useTitleScrolling()
  return (
    <label className="puce flex items-center gap-2 text-sm font-medium motion-reduce:hidden">
      <input
        type="checkbox"
        role="switch"
        className="toggle toggle-sm toggle-primary"
        checked={enabled}
        onChange={(event) => setEnabled(event.target.checked)}
      />
      <CheckIcon aria-hidden weight="bold" className="puce-coche" />
      Texte défilant
    </label>
  )
}
