import { useEffect, useRef } from 'react'

export function useTeacherModalLock(open: boolean, onEscape?: () => void) {
  const escapeHandler = useRef(onEscape)
  escapeHandler.current = onEscape

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    const getDialog = () => document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
    const focusFirst = () => {
      const dialog = getDialog()
      if (!dialog) return
      const target = dialog.querySelector<HTMLElement>('[autofocus], button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      const focusTarget = target ?? dialog
      focusTarget.focus()
    }
    const focusFrame = window.requestAnimationFrame(focusFirst)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        escapeHandler.current?.()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = getDialog()
      if (!dialog) return
      const focusables = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      if (!focusables.length) { event.preventDefault(); dialog.focus(); return }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [open])
}
