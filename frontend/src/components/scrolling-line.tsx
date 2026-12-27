import { useEffect, useRef, type ReactNode } from 'react'
import { useTitleScrolling } from '@/hooks/use-title-scrolling'

const START_PAUSE_MS = 2000
const END_PAUSE_MS = 1500
const FADE_MS = 400
const PIXELS_PER_SECOND = 30
const FAST_RATE = 2.5

export function ScrollingLine({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLSpanElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const [enabled] = useTitleScrolling()

  useEffect(() => {
    const box = frame.current
    const element = line.current
    const row = element?.closest('li')
    if (!enabled || !box || !element || !row) {
      return
    }
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let animation: Animation | undefined
    let disposed = false

    function setSpeed() {
      animation?.updatePlaybackRate(
        row!.matches(':hover, :focus-within') ? FAST_RATE : 1,
      )
    }

    function stop() {
      animation?.cancel()
      animation = undefined
      element!.style.width = ''
      element!.style.overflow = ''
    }

    function start() {
      stop()
      const distance = element!.scrollWidth - element!.clientWidth
      if (distance <= 1 || reducedMotion.matches) {
        return
      }
      element!.style.width = 'max-content'
      element!.style.overflow = 'visible'
      const travel = (distance / PIXELS_PER_SECOND) * 1000
      const duration = START_PAUSE_MS + travel + END_PAUSE_MS + FADE_MS * 2
      const at = (ms: number) => ms / duration
      const scrolled = START_PAUSE_MS + travel
      const faded = scrolled + END_PAUSE_MS + FADE_MS
      const origin = 'translateX(0)'
      const end = `translateX(-${distance}px)`
      animation = element!.animate(
        [
          { transform: origin, opacity: 1, offset: 0 },
          { transform: origin, opacity: 1, offset: at(START_PAUSE_MS) },
          { transform: end, opacity: 1, offset: at(scrolled) },
          { transform: end, opacity: 1, offset: at(scrolled + END_PAUSE_MS) },
          { transform: end, opacity: 0, offset: at(faded) },
          { transform: origin, opacity: 0, offset: at(faded) },
          { transform: origin, opacity: 1, offset: 1 },
        ],
        { duration, iterations: Infinity },
      )
      setSpeed()
    }

    const later = () => requestAnimationFrame(setSpeed)
    const resize = new ResizeObserver(start)
    resize.observe(box)
    document.fonts.ready.then(() => {
      if (!disposed) {
        start()
      }
    })
    reducedMotion.addEventListener('change', start)
    row.addEventListener('mouseenter', setSpeed)
    row.addEventListener('focusin', setSpeed)
    row.addEventListener('mouseleave', setSpeed)
    row.addEventListener('focusout', later)
    return () => {
      disposed = true
      resize.disconnect()
      stop()
      reducedMotion.removeEventListener('change', start)
      row.removeEventListener('mouseenter', setSpeed)
      row.removeEventListener('focusin', setSpeed)
      row.removeEventListener('mouseleave', setSpeed)
      row.removeEventListener('focusout', later)
    }
  }, [enabled])

  return (
    <span ref={frame} className="-m-1 block min-w-0 overflow-hidden p-1">
      <span ref={line} className="block truncate">
        {children}
      </span>
    </span>
  )
}
