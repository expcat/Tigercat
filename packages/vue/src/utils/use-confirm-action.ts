import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import {
  createDismissActionEvent,
  settleDismissAction,
  type DismissActionEvent
} from '@expcat/tigercat-core'

export function useConfirmAction(
  open: () => boolean,
  handler: (event: DismissActionEvent) => unknown,
  close: () => void
): { confirming: Ref<boolean>; confirm: () => Promise<void> } {
  const confirming = ref(false)
  let current = 0

  // A controlled close request can be declined. Follow the actual visibility.
  const reset = () => {
    current++
    confirming.value = false
  }
  watch(open, reset, { flush: 'sync' })
  onBeforeUnmount(reset)

  const confirm = async () => {
    if (!open() || confirming.value) return
    const request = ++current
    const event = createDismissActionEvent()
    let result: unknown
    try {
      result = handler(event)
    } catch {
      return
    }
    if (event.defaultPrevented) return
    const pending =
      typeof result === 'object' &&
      result !== null &&
      typeof (result as Promise<unknown>).then === 'function'
    if (pending && current === request) confirming.value = true
    const outcome = await settleDismissAction(result, event)
    if (current !== request) return
    if (pending) confirming.value = false
    if (outcome === 'close') close()
  }

  return { confirming, confirm }
}
