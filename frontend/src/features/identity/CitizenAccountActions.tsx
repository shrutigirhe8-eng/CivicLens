import { useEffect, useRef, useState } from 'react'
import type { MouseEventHandler } from 'react'
import './citizen-account-actions.css'

type Props = {
  initials: string
  displayName?: string
  onProfile: MouseEventHandler<HTMLAnchorElement>
  onLogout: () => void
}

export default function CitizenAccountActions({ initials, displayName, onProfile, onLogout }: Props) {
  const [open, setOpen] = useState(false)
  const hovering = useRef(false)
  const disclosure = useRef<HTMLDivElement>(null)
  const avatar = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointer(event: PointerEvent) {
      if (event.target instanceof Node && !disclosure.current?.contains(event.target)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      avatar.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function cancel() {
    dialog.current?.close()
    avatar.current?.focus()
  }

  return (
    <div className="citizen-account-actions" ref={disclosure}
      onPointerEnter={event => {
        if (event.pointerType !== 'mouse' || dialog.current?.open) return
        hovering.current = true
        setOpen(true)
      }}
      onPointerLeave={event => {
        if (event.pointerType !== 'mouse') return
        hovering.current = false
        setOpen(false)
      }}>
      <button type="button" className="profile-avatar" ref={avatar} aria-label="Citizen account"
        aria-expanded={open} aria-controls="citizen-account-links"
        onClick={event => setOpen(wasOpen => (event.detail > 0 && hovering.current) || !wasOpen)}>
        {initials}
      </button>
      {displayName && <span className="dashboard-account-name"><strong>{displayName}</strong><small>Citizen account</small></span>}
      <div className="citizen-account-links" id="citizen-account-links" hidden={!open}>
        <a href="/profile" onClick={event => { setOpen(false); onProfile(event) }}>Profile</a>
        <button type="button" onClick={() => {
          setOpen(false)
          dialog.current?.showModal()
          cancelButton.current?.focus()
        }}>Logout</button>
      </div>
      <dialog className="citizen-logout-dialog" ref={dialog} aria-labelledby="citizen-logout-title"
        onCancel={event => { event.preventDefault(); cancel() }}
        onKeyDown={event => {
          if (event.key !== 'Tab') return
          const boundary = event.shiftKey ? cancelButton.current : confirmButton.current
          if (document.activeElement !== boundary) return
          event.preventDefault()
          const next = event.shiftKey ? confirmButton.current : cancelButton.current
          next?.focus()
        }}>
        <button type="button" className="citizen-logout-close" ref={cancelButton}
          aria-label="Close logout confirmation" onClick={cancel}>
          <span aria-hidden="true">×</span>
        </button>
        <h2 id="citizen-logout-title">Log out of CivicLens?</h2>
        <div>
          <button type="button" ref={confirmButton} className="primary" onClick={() => {
            dialog.current?.close()
            onLogout()
          }}>Logout</button>
        </div>
      </dialog>
    </div>
  )
}
