import type { UseFullscreenOptions } from '../types/use-fullscreen'
import {
  exitElementFullscreen,
  isElementFullscreen,
  isFullscreenSupported,
  requestElementFullscreen,
  resolveFullscreenTarget,
  subscribeFullscreenChange
} from '../utils/fullscreen-utils'

interface FullscreenTarget {
  source: UseFullscreenOptions['target']
  element: Element | null
}

interface FullscreenObserver {
  read: () => FullscreenTarget
  update: (target: FullscreenTarget) => void
  change: (action: 'enter' | 'exit' | 'toggle', options?: UseFullscreenOptions) => Promise<void>
  stop: () => void
}

export function createFullscreenObserver(
  getOptions: () => UseFullscreenOptions,
  setSupported: (supported: boolean) => void,
  setFullscreen: (active: boolean) => void
): FullscreenObserver {
  let current: FullscreenTarget | undefined
  let owner: Document | undefined
  let unsubscribe: (() => void) | undefined

  function read(options = getOptions()): FullscreenTarget {
    const source = options.target
    return { source, element: resolveFullscreenTarget(source) }
  }

  function listen(element: Element | null): void {
    if (unsubscribe && owner === element?.ownerDocument) return
    unsubscribe?.()
    owner = element?.ownerDocument
    setSupported(isFullscreenSupported(element))
    unsubscribe = subscribeFullscreenChange(() => sync(read()), element)
  }

  function sync(target: FullscreenTarget, notify = true): boolean {
    current = target
    listen(target.element)
    const active = isElementFullscreen(target.element)
    setFullscreen(active)
    if (notify) getOptions().onChange?.(active)
    return active
  }

  return {
    read,
    update(target) {
      if (
        current &&
        current.source === target.source &&
        current.element === target.element &&
        owner === target.element?.ownerDocument
      ) {
        return
      }
      sync(target)
    },
    async change(action, options) {
      // A getter can switch documents between renders. Decide and act on the
      // same element, leaving change notifications to the native event.
      const target = read(options)
      if (!target.element) return
      const active = unsubscribe ? sync(target, false) : isElementFullscreen(target.element)
      if (action === 'enter' && active) return
      if (action === 'exit' && !active) return
      try {
        if (active) await exitElementFullscreen(target.element)
        else await requestElementFullscreen(target.element)
      } catch (error) {
        const message = active ? 'Fullscreen exit failed' : 'Fullscreen request failed'
        const currentOptions = options ?? getOptions()
        currentOptions.onError?.(error instanceof Error ? error : new Error(message))
      }
    },
    stop() {
      unsubscribe?.()
      unsubscribe = undefined
      owner = undefined
      current = undefined
    }
  }
}
