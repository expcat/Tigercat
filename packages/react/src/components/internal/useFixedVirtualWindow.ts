import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import {
  getAutoCompleteAlignScrollTop,
  getAutoCompleteVirtualRange,
  type VirtualRange
} from '@expcat/tigercat-core'
import {
  createFixedPickerKeyboardScroll,
  getFixedPickerRevealTop,
  getFixedPickerResizeTop,
  observeFixedPickerHeight,
  writeFixedPickerScrollTop
} from '../../../../core/src/internal/fixed-picker-viewport'

/** Fixed-height picker window. Arithmetic is `fixedSizeStrategy` via the auto-complete helpers. */
export function useFixedVirtualWindow(options: {
  enabled: boolean
  activeIndex: number
  itemHeight: number
  viewport: number
  count: number
}) {
  const { enabled, activeIndex, itemHeight, count, viewport: fallbackHeight } = options
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(0)
  const [keyboardScroll] = useState(createFixedPickerKeyboardScroll)
  const scrollRef = useRef(0)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const stopMeasuring = useRef<(() => void) | undefined>(undefined)
  const initializedNodes = useRef<WeakSet<HTMLDivElement> | undefined>(undefined)
  const latest = useRef({ activeIndex, itemHeight })
  latest.current = { activeIndex, itemHeight }

  const updateTop = useCallback((top: number) => {
    scrollRef.current = top
    setScrollTop(top)
  }, [])

  const bindRef = useCallback(
    (element: HTMLDivElement | null) => {
      stopMeasuring.current?.()
      keyboardScroll.reset()
      scrollerRef.current = enabled ? element : null
      stopMeasuring.current = undefined
      if (!element) return

      const initialized = (initializedNodes.current ??= new WeakSet())
      if (!enabled) {
        // This listbox can become virtual while it is still mounted.
        initialized.add(element)
        return
      }

      stopMeasuring.current = observeFixedPickerHeight(element, (height, previous) => {
        setHeight(height)
        if (height <= 0) return
        if (!initialized.has(element)) {
          initialized.add(element)
          updateTop(writeFixedPickerScrollTop(element, scrollRef.current))
          return
        }

        const { activeIndex, itemHeight } = latest.current
        updateTop(
          previous > 0
            ? getFixedPickerResizeTop(element, activeIndex, itemHeight, scrollRef.current, previous)
            : element.scrollTop
        )
      })
    },
    [enabled, keyboardScroll, updateTop]
  )

  const align = useCallback(
    (index: number, reveal = false) => {
      if (!enabled) return
      const el = scrollerRef.current
      const measured = el?.clientHeight || 0
      const viewport = measured || fallbackHeight
      const top = el && measured ? el.scrollTop : scrollRef.current
      const next = reveal
        ? getFixedPickerRevealTop(top, index, itemHeight, viewport)
        : getAutoCompleteAlignScrollTop(top, index, itemHeight, viewport)
      if (measured) setHeight(measured)
      updateTop(
        el && measured
          ? reveal
            ? keyboardScroll.scroll(el, next)
            : writeFixedPickerScrollTop(el, next)
          : next
      )
    },
    [enabled, fallbackHeight, itemHeight, keyboardScroll, updateTop]
  )

  useLayoutEffect(() => {
    align(activeIndex)
  }, [activeIndex, align, count])

  const range: VirtualRange | null = enabled
    ? getAutoCompleteVirtualRange(scrollTop, height || fallbackHeight, count, itemHeight)
    : null
  const activeInWindow =
    !enabled || (range != null && activeIndex >= range.startIndex && activeIndex <= range.endIndex)

  const onScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const top = event.currentTarget.scrollTop
    keyboardScroll.onScroll(top)
    updateTop(top)
  }

  return {
    bindRef,
    range,
    activeInWindow,
    onScroll,
    align,
    keyboardHover: (event: MouseEvent) => keyboardScroll.hover(scrollerRef.current, event)
  }
}
