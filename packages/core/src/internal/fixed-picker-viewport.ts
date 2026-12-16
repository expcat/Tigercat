export const fixedPickerViewportClasses = 'max-sm:max-h-none!'

/** Reveal a complete fixed-height option, when the viewport can fit one. */
export function getFixedPickerRevealTop(
  top: number,
  index: number,
  itemHeight: number,
  viewport: number
): number {
  if (index < 0 || viewport <= 0) return top
  const start = index * itemHeight
  return Math.min(start, Math.max(top, start + itemHeight - viewport))
}

export function writeFixedPickerScrollTop(element: HTMLElement, top: number): number {
  if (element.scrollTop !== top) element.scrollTop = top
  return element.scrollTop
}

export function getFixedPickerResizeTop(
  element: HTMLElement,
  index: number,
  itemHeight: number,
  previousTop: number,
  previousHeight: number
): number {
  // Manual scrolling may already have moved the active option out of view.
  const wasVisible =
    index >= 0 &&
    getFixedPickerRevealTop(previousTop, index, itemHeight, previousHeight) === previousTop
  return wasVisible
    ? writeFixedPickerScrollTop(
        element,
        getFixedPickerRevealTop(element.scrollTop, index, itemHeight, element.clientHeight)
      )
    : element.scrollTop
}

/** Chromium can hit-test a stationary mouse again after keyboard scrolling. */
export function createFixedPickerKeyboardScroll() {
  let keyboardTop: number | undefined
  return {
    scroll(element: HTMLElement, top: number): number {
      const previous = element.scrollTop
      const next = writeFixedPickerScrollTop(element, top)
      if (next !== previous) keyboardTop = next
      return next
    },
    hover(element: HTMLElement | null, event: MouseEvent): 'rehit' | 'move' | undefined {
      if (keyboardTop === undefined || !event.isTrusted) return
      if (element?.scrollTop !== keyboardTop) {
        keyboardTop = undefined
        return
      }
      if (event.type !== 'mousemove') return 'rehit'
      keyboardTop = undefined
      return 'move'
    },
    onScroll(top: number): void {
      if (top !== keyboardTop) keyboardTop = undefined
    },
    reset(): void {
      keyboardTop = undefined
    }
  }
}

export function observeFixedPickerHeight(
  element: HTMLElement,
  onHeight: (height: number, previous: number) => void
): (() => void) | undefined {
  let previous = element.clientHeight
  onHeight(previous, 0)
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => {
    const height = element.clientHeight
    if (height === previous) return
    const before = previous
    previous = height
    onHeight(height, before)
  })
  observer.observe(element)
  return () => observer.disconnect()
}
