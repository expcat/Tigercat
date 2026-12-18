import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import {
  createDismissActionEvent,
  settleDismissAction,
  type DismissActionEvent
} from '@expcat/tigercat-core'

export function useConfirmAction(
  open: boolean,
  handler: ((event: DismissActionEvent) => unknown) | undefined,
  close: () => void
): { confirming: boolean; isPending: () => boolean; confirm: () => Promise<void> } {
  const [confirming, setConfirming] = useState(false)
  const requestRef = useRef<{ pending: boolean } | null>(null)

  // Only a committed visibility change or unmount ends the current opening.
  useLayoutEffect(() => {
    if (!open) setConfirming(false)
    return () => {
      requestRef.current = null
    }
  }, [open])

  const confirm = useCallback(async () => {
    if (!open || requestRef.current?.pending) return
    const request = { pending: false }
    requestRef.current = request
    const event = createDismissActionEvent()
    let result: unknown
    try {
      result = handler?.(event)
    } catch {
      return
    }
    if (event.defaultPrevented) return
    request.pending =
      typeof result === 'object' &&
      result !== null &&
      typeof (result as Promise<unknown>).then === 'function'
    if (request.pending && requestRef.current === request) setConfirming(true)
    const outcome = await settleDismissAction(result, event)
    if (requestRef.current !== request) return
    requestRef.current = null
    if (request.pending) setConfirming(false)
    if (outcome === 'close') close()
  }, [open, handler, close])

  return { confirming, isPending: () => !!requestRef.current?.pending, confirm }
}
