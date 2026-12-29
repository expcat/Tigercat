import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState
} from 'react'
import type {
  VirtualListHandle,
  VirtualListProps as CoreVirtualListProps,
  VirtualListSizeStrategy,
  VirtualScrollAlign
} from '@expcat/tigercat-core'
import {
  virtualListContainerClasses,
  virtualListInnerClasses,
  fixedSizeStrategy,
  variableSizeStrategy,
  dynamicSizeStrategy,
  classNames,
  observeSize,
  readMarginBoxBlockSize,
  resolveScrollportViewport,
  resolveVirtualListKeyboardIndex,
  scrollTopForVirtualAlign,
  warnFixedRowOverflow
} from '@expcat/tigercat-core'

declare const process: { env: { NODE_ENV?: string } }

export type { VirtualListHandle }

type AttemptedMeasureCache = {
  strategy: VirtualListSizeStrategy
  byKey: Map<string | number, number>
}

type ItemKeysSyncCache = {
  strategy: VirtualListSizeStrategy
  itemCount: number
  keys: Array<string | number> | null
}

function commitMeasuredHeight(
  cacheRef: { current: AttemptedMeasureCache | null },
  strat: VirtualListSizeStrategy,
  index: number,
  measured: number,
  key: string | number
): boolean {
  if (!strat.updateItemHeight || measured <= 0) return false
  const before = strat.getItemHeight(index)
  if (measured === before) return false
  if (!cacheRef.current || cacheRef.current.strategy !== strat) {
    cacheRef.current = { strategy: strat, byKey: new Map() }
  }
  if (cacheRef.current.byKey.get(key) === measured) return false
  strat.updateItemHeight(index, measured, key)
  const after = strat.getItemHeight(index)
  cacheRef.current.byKey.set(key, measured)
  return after !== before
}

export interface VirtualListProps
  extends
    CoreVirtualListProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onScroll' | 'children'> {
  /** Render function for each item — receives { index } */
  renderItem: (info: { index: number }) => React.ReactNode
  /**
   * Called with the current `scrollTop` in px (not a DOM Event).
   */
  onScroll?: (scrollTop: number) => void
  /**
   * Rendered inside the scroller after the window. Not an item and not measured.
   * Use this for a load-more sentinel that must not sit inside a feed.
   */
  footer?: React.ReactNode
}

export const VirtualList = forwardRef<VirtualListHandle, VirtualListProps>(function VirtualList(
  {
    itemCount = 0,
    itemHeight,
    estimatedItemHeight,
    getItemHeight,
    sizeStrategy: customStrategy,
    height = 400,
    overscan = 5,
    getItemKey,
    ariaLabel,
    className,
    renderItem,
    onScroll,
    style,
    role,
    footer,
    ...rest
  },
  ref
) {
  const [scrollTop, setScrollTop] = useState(0)
  const [clientHeight, setClientHeight] = useState(0)
  const [, bumpMeasuredLayout] = useReducer((count: number) => count + 1, 0)
  const containerRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef(new Map<number, HTMLDivElement>())
  const fixedDiagSignatureRef = useRef<string | null>(null)
  const observedRows = useRef(new Map<HTMLDivElement, { index: number; cleanup: () => void }>())
  const rowRefCallbacks = useRef(new Map<number, (node: HTMLDivElement | null) => void>())
  const dynamicStrategyRef = useRef<VirtualListSizeStrategy | null>(null)
  const variableStrategyRef = useRef<VirtualListSizeStrategy | null>(null)
  const fixedStrategyRef = useRef<VirtualListSizeStrategy | null>(null)
  const fixedHeightRef = useRef<number | null>(null)
  const lastEstimatedRef = useRef<number | undefined>(undefined)
  const getItemHeightRef = useRef(getItemHeight)
  getItemHeightRef.current = getItemHeight
  const getItemKeyRef = useRef(getItemKey)
  getItemKeyRef.current = getItemKey
  const pendingAlignRef = useRef<{ index: number; align: VirtualScrollAlign } | null>(null)
  const activeIndexRef = useRef(0)
  const itemKeysSyncRef = useRef<ItemKeysSyncCache | null>(null)
  const attemptedMeasuresRef = useRef<AttemptedMeasureCache | null>(null)

  const fixedHeight =
    itemHeight != null && estimatedItemHeight == null && !getItemHeight && !customStrategy
  const dynamicEstimate =
    estimatedItemHeight ?? (fixedHeight || getItemHeight || customStrategy ? undefined : 40)
  const isBuiltInDynamicStrategy = !customStrategy && !getItemHeight && dynamicEstimate != null

  let strategy: VirtualListSizeStrategy
  if (customStrategy) {
    dynamicStrategyRef.current = null
    variableStrategyRef.current = null
    strategy = customStrategy
  } else if (getItemHeight) {
    dynamicStrategyRef.current = null
    if (!variableStrategyRef.current) {
      variableStrategyRef.current = variableSizeStrategy(
        (index) => getItemHeightRef.current?.(index) ?? 0,
        itemCount
      )
    } else {
      variableStrategyRef.current.syncHeights?.(
        (index) => getItemHeightRef.current?.(index) ?? 0,
        itemCount
      )
    }
    strategy = variableStrategyRef.current
  } else if (dynamicEstimate != null) {
    variableStrategyRef.current = null
    if (!dynamicStrategyRef.current || lastEstimatedRef.current !== dynamicEstimate) {
      dynamicStrategyRef.current = dynamicSizeStrategy(dynamicEstimate, itemCount)
      lastEstimatedRef.current = dynamicEstimate
    }
    strategy = dynamicStrategyRef.current
  } else {
    dynamicStrategyRef.current = null
    variableStrategyRef.current = null
    const pinned = itemHeight ?? 40
    if (!fixedStrategyRef.current || fixedHeightRef.current !== pinned) {
      fixedStrategyRef.current = fixedSizeStrategy(pinned)
      fixedHeightRef.current = pinned
    }
    strategy = fixedStrategyRef.current
  }

  const canMeasure = typeof strategy.updateItemHeight === 'function'
  const strategyRef = useRef(strategy)
  strategyRef.current = strategy
  const viewport = resolveScrollportViewport(clientHeight, height)
  if (canMeasure && strategy.setItemKeys) {
    const prev = itemKeysSyncRef.current
    if (!getItemKey) {
      if (
        !prev ||
        prev.strategy !== strategy ||
        prev.itemCount !== itemCount ||
        prev.keys !== null
      ) {
        strategy.setItemKeys(Array.from({ length: itemCount }, (_, index) => index))
        itemKeysSyncRef.current = { strategy, itemCount, keys: null }
      }
    } else {
      const prevKeys =
        prev && prev.strategy === strategy && prev.itemCount === itemCount ? prev.keys : null
      let matches = prevKeys !== null
      if (prevKeys) {
        for (let i = 0; i < itemCount; i++) {
          if (!Object.is(getItemKey(i), prevKeys[i])) {
            matches = false
            break
          }
        }
      }
      if (!matches) {
        const nextKeys = Array.from({ length: itemCount }, (_, index) => getItemKey(index))
        strategy.setItemKeys(nextKeys)
        itemKeysSyncRef.current = { strategy, itemCount, keys: nextKeys }
      }
    }
  }
  const range = strategy.getRange(scrollTop, viewport, itemCount, overscan)

  useLayoutEffect(() => {
    const observed = observedRows.current
    const mountedItems = itemRefs.current
    return () => {
      observed.forEach((record) => record.cleanup())
      observed.clear()
      mountedItems.clear()
    }
  }, [])

  const getRowRef = (index: number) => {
    let callback = rowRefCallbacks.current.get(index)
    if (!callback) {
      let boundNode: HTMLDivElement | null = null
      callback = (node) => {
        if (boundNode === node && (!node || itemRefs.current.get(index) === node)) return
        const prevNode = boundNode
        boundNode = node
        if (prevNode && itemRefs.current.get(index) === prevNode) {
          itemRefs.current.delete(index)
        }
        if (!node) return
        itemRefs.current.set(index, node)
        if (observedRows.current.has(node)) return
        const record: { index: number; cleanup: () => void } = { index, cleanup: () => undefined }
        observedRows.current.set(node, record)
        record.cleanup = observeSize(node, () => {
          const currentIndex = record.index
          if (
            itemRefs.current.get(currentIndex) !== node ||
            observedRows.current.get(node) !== record
          ) {
            return
          }
          const currentStrategy = strategyRef.current
          const measured = readMarginBoxBlockSize(node)
          const itemKey = getItemKeyRef.current ? getItemKeyRef.current(currentIndex) : currentIndex
          if (
            commitMeasuredHeight(
              attemptedMeasuresRef,
              currentStrategy,
              currentIndex,
              measured,
              itemKey
            )
          ) {
            bumpMeasuredLayout()
          }
        })
      }
      rowRefCallbacks.current.set(index, callback)
    }
    return callback
  }

  useLayoutEffect(() => {
    const mountedNodes = new Set(itemRefs.current.values())
    for (const [node, record] of observedRows.current) {
      if (!mountedNodes.has(node)) {
        record.cleanup()
        observedRows.current.delete(node)
      }
    }
    itemRefs.current.forEach((node, index) => {
      const record = observedRows.current.get(node)
      if (record) record.index = index
    })
  })

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return undefined
    const read = () => {
      const next = el.clientHeight
      setClientHeight((current) => (current === next ? current : next))
    }
    read()
    return observeSize(el, read)
  }, [height])

  useLayoutEffect(() => {
    if (!canMeasure || !strategy.updateItemHeight) return undefined
    const keys = new Map<number, string | number>()
    for (let i = range.startIndex; i <= range.endIndex; i++) {
      keys.set(i, getItemKey ? getItemKey(i) : i)
    }
    if (isBuiltInDynamicStrategy && !getItemKey) {
      const prev = itemKeysSyncRef.current
      if (
        !prev ||
        prev.strategy !== strategy ||
        prev.itemCount !== itemCount ||
        prev.keys !== null
      ) {
        strategy.setItemKeys?.(Array.from({ length: itemCount }, (_, index) => index))
        itemKeysSyncRef.current = { strategy, itemCount, keys: null }
      }
    } else {
      strategy.setItemKeys?.(
        Array.from({ length: itemCount }, (_, index) => (getItemKey ? getItemKey(index) : index))
      )
    }
    const anchorIndex = range.startIndex >= 0 ? range.startIndex : 0
    const anchorKey = keys.get(anchorIndex) ?? anchorIndex
    strategy.noteAnchor?.(anchorKey, scrollTop)
    let changed = false
    itemRefs.current.forEach((el, index) => {
      if (!el) return
      const measured = readMarginBoxBlockSize(el)
      const key = keys.get(index) ?? index
      if (commitMeasuredHeight(attemptedMeasuresRef, strategy, index, measured, key)) {
        changed = true
      }
    })
    const corrected = strategy.consumeAnchorScrollTop?.()
    if (corrected != null && Math.abs(corrected - scrollTop) > 0.5) {
      const node = containerRef.current
      if (node) node.scrollTop = corrected
      setScrollTop(corrected)
      changed = true
    }
    const nextRange = strategy.getRange(scrollTop, viewport, itemCount, overscan)
    if (
      nextRange.startIndex !== range.startIndex ||
      nextRange.endIndex !== range.endIndex ||
      nextRange.totalHeight !== range.totalHeight ||
      nextRange.offsetTop !== range.offsetTop
    ) {
      changed = true
    }
    const pending = pendingAlignRef.current
    if (pending) {
      pendingAlignRef.current = null
      const offset = strategy.getItemOffset(pending.index)
      const size = strategy.getItemHeight(pending.index)
      const next = scrollTopForVirtualAlign({
        scrollTop: containerRef.current?.scrollTop ?? scrollTop,
        viewport,
        offset,
        size,
        align: pending.align
      })
      if (containerRef.current && containerRef.current.scrollTop !== next) {
        containerRef.current.scrollTop = next
      }
      if (next !== scrollTop) setScrollTop(next)
    }
    if (changed) bumpMeasuredLayout()
    return undefined
  }, [
    canMeasure,
    getItemKey,
    isBuiltInDynamicStrategy,
    itemCount,
    overscan,
    range.endIndex,
    range.offsetTop,
    range.startIndex,
    range.totalHeight,
    scrollTop,
    strategy,
    viewport
  ])

  const applyScrollTop = useCallback(
    (next: number) => {
      const el = containerRef.current
      const offset = Math.max(0, next)
      if (el && el.scrollTop !== offset) el.scrollTop = offset
      setScrollTop(offset)
      onScroll?.(offset)
    },
    [onScroll]
  )

  useImperativeHandle(
    ref,
    () => ({
      scrollToIndex(index: number, align: VirtualScrollAlign = 'start') {
        const safe = Number.isFinite(index) ? Math.floor(index) : 0
        const clamped = Math.max(0, Math.min(Math.max(itemCount - 1, 0), safe))
        pendingAlignRef.current = { index: clamped, align }
        activeIndexRef.current = clamped
        const next = scrollTopForVirtualAlign({
          scrollTop: containerRef.current?.scrollTop ?? scrollTop,
          viewport,
          offset: strategy.getItemOffset(clamped),
          size: strategy.getItemHeight(clamped),
          align
        })
        applyScrollTop(next)
      },
      scrollToOffset(offset: number) {
        applyScrollTop(Number.isFinite(offset) ? offset : 0)
      },
      getScrollElement() {
        return containerRef.current
      }
    }),
    [applyScrollTop, itemCount, scrollTop, strategy, viewport]
  )

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return
    const st = containerRef.current.scrollTop
    setScrollTop(st)
    onScroll?.(st)
  }, [onScroll])

  const { startIndex, endIndex, totalHeight, offsetTop } = range
  const indexes = Array.from(
    { length: Math.max(0, endIndex - startIndex + 1) },
    (_, offset) => startIndex + offset
  )
  const resolvedRole = role ?? 'list'
  const asList = resolvedRole === 'list'

  useLayoutEffect(() => {
    if (!fixedHeight) {
      fixedDiagSignatureRef.current = null
      return
    }
    const keys: Array<string | number> = []
    for (let index = startIndex; index <= endIndex; index++) {
      keys.push(getItemKey ? getItemKey(index) : index)
    }
    const signature = JSON.stringify([itemHeight ?? 0, keys])
    if (signature === fixedDiagSignatureRef.current) return
    fixedDiagSignatureRef.current = signature
    try {
      if (process.env.NODE_ENV && process.env.NODE_ENV !== 'production') {
        const wrapper = containerRef.current?.firstElementChild?.firstElementChild
        if (!wrapper) return
        for (const el of Array.from(wrapper.children)) {
          warnFixedRowOverflow(
            'VirtualList.itemHeight',
            (el as HTMLElement).scrollHeight,
            itemHeight ?? 0
          )
        }
      }
    } catch {
      // Silent when process.env.NODE_ENV is neither replaced nor available.
    }
  }, [endIndex, fixedHeight, getItemKey, itemHeight, startIndex])

  const items: React.ReactNode[] = []
  for (const i of indexes) {
    const itemH = strategy.getItemHeight(i)
    const key = getItemKey ? getItemKey(i) : i
    const itemA11y = asList
      ? { role: 'listitem' as const, 'aria-setsize': itemCount, 'aria-posinset': i + 1 }
      : {}
    if (canMeasure) {
      const index = i
      items.push(
        <div key={key} ref={getRowRef(index)} {...itemA11y} style={{ width: '100%' }}>
          {renderItem({ index })}
        </div>
      )
    } else {
      items.push(
        <div
          key={key}
          {...itemA11y}
          style={
            getItemHeight
              ? { width: '100%' }
              : { height: `${itemH}px`, width: '100%', minHeight: `${itemH}px` }
          }>
          {renderItem({ index: i })}
        </div>
      )
    }
  }

  const namedAriaLabel =
    ariaLabel ?? (typeof rest['aria-label'] === 'string' ? rest['aria-label'] : undefined)
  const keyboardScroll = Boolean(namedAriaLabel)

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!keyboardScroll || event.target !== event.currentTarget) return
    if (
      event.key !== 'ArrowDown' &&
      event.key !== 'ArrowUp' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return
    }
    event.preventDefault()
    const currentScrollTop = containerRef.current?.scrollTop ?? scrollTop
    const current = resolveVirtualListKeyboardIndex({
      activeIndex: activeIndexRef.current,
      scrollTop: currentScrollTop,
      viewport,
      itemCount,
      getItemOffset: strategy.getItemOffset,
      getItemHeight: strategy.getItemHeight
    })
    const next =
      event.key === 'End'
        ? Math.max(0, itemCount - 1)
        : event.key === 'Home'
          ? 0
          : event.key === 'ArrowDown'
            ? Math.min(Math.max(itemCount - 1, 0), current + 1)
            : Math.max(0, current - 1)
    activeIndexRef.current = next
    const aligned = scrollTopForVirtualAlign({
      scrollTop: currentScrollTop,
      viewport,
      offset: strategy.getItemOffset(next),
      size: strategy.getItemHeight(next),
      align: 'auto'
    })
    applyScrollTop(aligned)
  }

  return (
    <div
      {...rest}
      ref={containerRef}
      role={resolvedRole}
      tabIndex={keyboardScroll ? 0 : undefined}
      aria-label={namedAriaLabel}
      className={classNames(virtualListContainerClasses, className)}
      style={{ ...style, height: `${height}px` }}
      onScroll={handleScroll}
      onKeyDown={(event) => {
        if (keyboardScroll) handleKeyDown(event)
        rest.onKeyDown?.(event)
      }}>
      <div className={virtualListInnerClasses} style={{ height: `${totalHeight}px` }}>
        <div
          style={{
            transform: `translateY(${offsetTop}px)`,
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%'
          }}>
          {items}
        </div>
      </div>
      {footer}
    </div>
  )
})

VirtualList.displayName = 'VirtualList'
