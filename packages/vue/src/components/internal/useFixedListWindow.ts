import { computed, ref, watch, type ComputedRef } from 'vue'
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
export function useFixedListWindow(options: {
  enabled: () => boolean
  activeIndex: () => number
  itemHeight: () => number
  viewport: () => number
  count: () => number
}): {
  range: ComputedRef<VirtualRange>
  activeInWindow: ComputedRef<boolean>
  onScroll: (event: Event) => void
  bindRef: (el: HTMLDivElement | null) => void
  align: (index: number, reveal?: boolean) => void
  keyboardHover: (event: MouseEvent) => 'rehit' | 'move' | undefined
} {
  const scrollTop = ref(0)
  const height = ref(0)
  const keyboardScroll = createFixedPickerKeyboardScroll()
  let scroller: HTMLDivElement | null = null
  let stopMeasuring: (() => void) | undefined

  function align(index: number, reveal = false) {
    if (!options.enabled()) return
    const measured = scroller?.clientHeight || 0
    const viewport = measured || options.viewport()
    const top = scroller && measured ? scroller.scrollTop : scrollTop.value
    const itemHeight = options.itemHeight()
    const next = reveal
      ? getFixedPickerRevealTop(top, index, itemHeight, viewport)
      : getAutoCompleteAlignScrollTop(top, index, itemHeight, viewport)
    if (measured) height.value = measured
    scrollTop.value =
      scroller && measured
        ? reveal
          ? keyboardScroll.scroll(scroller, next)
          : writeFixedPickerScrollTop(scroller, next)
        : next
  }

  watch(
    [options.enabled, options.activeIndex, options.itemHeight, options.viewport, options.count],
    () => align(options.activeIndex()),
    { flush: 'post' }
  )

  const range = computed(() =>
    getAutoCompleteVirtualRange(
      scrollTop.value,
      height.value || options.viewport(),
      options.count(),
      options.itemHeight()
    )
  )
  const activeInWindow = computed(() => {
    if (!options.enabled()) return true
    const index = options.activeIndex()
    const window = range.value
    return index >= window.startIndex && index <= window.endIndex
  })

  function onScroll(event: Event) {
    const top = (event.currentTarget as HTMLElement).scrollTop
    keyboardScroll.onScroll(top)
    scrollTop.value = top
  }

  function bindRef(el: HTMLDivElement | null) {
    if (el === scroller) return
    stopMeasuring?.()
    keyboardScroll.reset()
    scroller = el
    stopMeasuring = undefined
    if (!el) return
    // Vue can bind the ref before the node receives its first layout.
    let restore = true
    stopMeasuring = observeFixedPickerHeight(el, (heightNow, previous) => {
      height.value = heightNow
      if (heightNow <= 0) return
      if (restore) {
        restore = false
        scrollTop.value = writeFixedPickerScrollTop(el, scrollTop.value)
        return
      }
      scrollTop.value = getFixedPickerResizeTop(
        el,
        options.activeIndex(),
        options.itemHeight(),
        scrollTop.value,
        previous
      )
    })
  }

  return {
    range,
    activeInWindow,
    onScroll,
    bindRef,
    align,
    keyboardHover: (event) => keyboardScroll.hover(scroller, event)
  }
}
