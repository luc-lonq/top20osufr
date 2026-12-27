import { useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function ConfirmButton({
  children,
  label,
  className,
  disabled,
  title,
  description,
  confirmLabel,
  danger,
  onConfirm,
}: {
  children: ReactNode
  label?: string
  className: string
  disabled?: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [shown, setShown] = useState({ title, description, confirmLabel })
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          setShown({ title, description, confirmLabel })
          dialog.current?.showModal()
        }}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        className="modal"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
      >
        <div className="modal-box verre space-y-4 border border-rule-2 text-left whitespace-normal">
          <h2 id={`${id}-title`} className="text-xl">
            {shown.title}
          </h2>
          <p id={`${id}-description`} className="font-normal text-ink-2">
            {shown.description}
          </p>
          <div className="modal-action">
            <form method="dialog">
              <button className="btn btn-ghost">Annuler</button>
            </form>
            <button
              type="button"
              className={cn('btn', danger ? 'btn-error' : 'btn-primary')}
              onClick={() => {
                dialog.current?.close()
                onConfirm()
              }}
            >
              {shown.confirmLabel}
            </button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button tabIndex={-1}>Annuler</button>
        </form>
      </dialog>
    </>
  )
}
