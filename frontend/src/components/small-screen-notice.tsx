import { useEffect, useRef } from 'react'

const STORAGE_KEY = 'small-screen-notice'
const SMALL_SCREEN = '(width < 48rem)'

function alreadySeen() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return false
  }
}

function remember() {
  try {
    localStorage.setItem(STORAGE_KEY, 'seen')
  } catch {
    return
  }
}

export function SmallScreenNotice() {
  const dialog = useRef<HTMLDialogElement>(null)
  const dismissed = useRef(false)

  useEffect(() => {
    const smallScreen = matchMedia(SMALL_SCREEN)

    function show() {
      if (
        smallScreen.matches &&
        !dismissed.current &&
        !alreadySeen() &&
        !document.querySelector('dialog[open]')
      ) {
        dialog.current?.showModal()
      }
    }

    show()
    smallScreen.addEventListener('change', show)
    return () => smallScreen.removeEventListener('change', show)
  }, [])

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby="small-screen-title"
      aria-describedby="small-screen-description"
      onClose={() => {
        dismissed.current = true
        remember()
      }}
    >
      <div className="modal-box verre space-y-4 border border-rule-2">
        <h2 id="small-screen-title" className="text-xl">
          Plus confortable sur un écran large&nbsp;!
        </h2>
        <div id="small-screen-description" className="space-y-3 text-ink-2">
          <p>
            La version mobile fonctionne bien, mais le site est plus agréable
            sur un ordinateur ou dans une fenêtre plus large.
          </p>
          <p>Amusez-vous bien, et bon vote&nbsp;!</p>
        </div>
        <form
          method="dialog"
          className="modal-action @container items-end justify-between gap-3"
        >
          <p className="text-[clamp(0.75rem,5.5cqi,0.9375rem)] whitespace-nowrap text-ink-3">
            lonq &amp; JapWhite
          </p>
          <button className="btn btn-primary shrink-0">Bien compris&nbsp;!</button>
        </form>
      </div>
    </dialog>
  )
}
