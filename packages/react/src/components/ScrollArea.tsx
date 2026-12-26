import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  applyScrollAreaWheel,
  classNames,
  computeScrollAreaKeyboardDelta,
  computeScrollAreaState,
  computeScrollFromThumbOffset,
  computeScrollFromTrackPoint,
  createDocumentDragSession,
  createEmptyScrollAreaState,
  detectRtlScrollLeftModel,
  scrollAreaTrackLength,
  getScrollAreaBoxStyle,
  getScrollAreaContentClasses,
  getScrollAreaGutterStyle,
  getScrollAreaLabels,
  getScrollAreaScrollbarClasses,
  getScrollAreaScrollbarPlacementStyle,
  getScrollAreaShadowClasses,
  getScrollAreaShadowSides,
  getScrollAreaShadowStyle,
  getScrollAreaThumbClasses,
  getScrollAreaThumbStyle,
  getScrollAreaViewportClasses,
  isScrollAreaAxisEnabled,
  logicalInlineScrollPosition,
  mergeTigerLocale,
  observeScrollAreaSize,
  physicalInlineScrollFromLogical,
  readInlineDirection,
  readScrollAreaMetrics,
  isScrollAreaViewportKeyTarget,
  resolveScrollAreaViewportTabIndex,
  scrollAreaRootClasses,
  scrollAreaViewportMeasuredClasses,
  prefersReducedMotion,
  scrollAreaMotionBehavior,
  shouldRenderScrollAreaScrollbar,
  SCROLL_AREA_MIN_THUMB_SIZE,
  isHTMLElement,
  type DocumentDragSession,
  type DocumentDragSessionEvent,
  type ScrollAreaAxis,
  type ScrollAreaInstance,
  type ScrollAreaProps as CoreScrollAreaProps,
  type ScrollAreaScrollDetail,
  type ScrollAreaScrollToOptions,
  type RtlScrollLeftModel,
  type ScrollAreaState
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'

export interface ScrollAreaProps
  extends
    Omit<CoreScrollAreaProps, 'onScroll'>,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onScroll' | 'className'> {
  onScroll?: (detail: ScrollAreaScrollDetail) => void
  nativeBars?: boolean
}

export type { ScrollAreaInstance }

function readInlineScrollModel(viewport: HTMLElement): RtlScrollLeftModel | undefined {
  if (readInlineDirection(viewport) !== 'rtl') return undefined
  return detectRtlScrollLeftModel(viewport.ownerDocument)
}

function peelA11y(rest: Record<string, unknown>): {
  a11y: Record<string, unknown>
  root: Record<string, unknown>
} {
  const a11y: Record<string, unknown> = {}
  const root: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(rest)) {
    if (key === 'tabIndex' || key.startsWith('aria-')) a11y[key] = value
    else root[key] = value
  }
  return { a11y, root }
}

function isSameAxisState(a: ScrollAreaState['x'], b: ScrollAreaState['x']): boolean {
  return (
    a.scrollable === b.scrollable &&
    Object.is(a.thumbSize, b.thumbSize) &&
    Object.is(a.thumbOffset, b.thumbOffset) &&
    Object.is(a.progress, b.progress) &&
    a.atStart === b.atStart &&
    a.atEnd === b.atEnd
  )
}

function isSameScrollAreaState(a: ScrollAreaState, b: ScrollAreaState): boolean {
  return isSameAxisState(a.x, b.x) && isSameAxisState(a.y, b.y)
}

export const ScrollArea = forwardRef<ScrollAreaInstance, ScrollAreaProps>(function ScrollArea(
  {
    axis = 'vertical',
    scrollbar = 'auto',
    scrollbarSize = 'md',
    shadow = false,
    minThumbSize = SCROLL_AREA_MIN_THUMB_SIZE,
    height,
    maxHeight,
    width,
    maxWidth,
    ariaLabel,
    className,
    viewportClassName,
    children,
    onScroll,
    nativeBars = false,
    locale,
    ...rest
  },
  ref
) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const dragSessionRef = useRef<DocumentDragSession | null>(null)
  const stateRef = useRef<ScrollAreaState>(createEmptyScrollAreaState())
  const [state, setState] = useState<ScrollAreaState>(stateRef.current)
  const [measured, setMeasured] = useState(false)
  const [draggingAxis, setDraggingAxis] = useState<ScrollAreaAxis | null>(null)
  const [scrolling, setScrolling] = useState(false)
  const scrollTimer = useRef<number>(0)
  const onScrollRef = useRef(onScroll)
  onScrollRef.current = onScroll
  const config = useTigerConfig()
  const labels = getScrollAreaLabels(mergeTigerLocale(config.locale, locale))
  const { a11y, root: rootRest } = peelA11y(rest as Record<string, unknown>)

  const syncState = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const metrics = readScrollAreaMetrics(viewport)
    const inlineDirection = readInlineDirection(viewport)
    const inlineModel = readInlineScrollModel(viewport)
    const base = computeScrollAreaState(metrics, minThumbSize, inlineDirection, inlineModel)
    const visibleY = !nativeBars && shouldRenderScrollAreaScrollbar(scrollbar, axis, 'y', base.y)
    const visibleX = !nativeBars && shouldRenderScrollAreaScrollbar(scrollbar, axis, 'x', base.x)
    const next =
      visibleX && visibleY
        ? computeScrollAreaState(metrics, minThumbSize, inlineDirection, inlineModel, {
            size: scrollbarSize,
            x: true,
            y: true
          })
        : base
    if (!isSameScrollAreaState(stateRef.current, next)) {
      stateRef.current = next
      setState(next)
    }
    setMeasured(true)
  }, [axis, minThumbSize, nativeBars, scrollbar, scrollbarSize])

  const handleScroll = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    syncState()
    setScrolling(true)
    window.clearTimeout(scrollTimer.current)
    scrollTimer.current = window.setTimeout(() => setScrolling(false), 600)
    onScrollRef.current?.({
      scrollTop: viewport.scrollTop,
      scrollLeft: viewport.scrollLeft,
      state: stateRef.current
    })
  }, [syncState])

  const applyScroll = useCallback(
    (axis: ScrollAreaAxis, logical: number, ending = false) => {
      const viewport = viewportRef.current
      if (!viewport) return
      if (axis === 'y') viewport.scrollTop = logical
      else {
        viewport.scrollLeft = physicalInlineScrollFromLogical(
          logical,
          viewport.scrollWidth,
          viewport.clientWidth,
          readInlineDirection(viewport),
          viewport.scrollLeft,
          readInlineScrollModel(viewport)
        )
      }
      // The native scroll event reports the final write once.
      if (ending) syncState()
      else handleScroll()
    },
    [handleScroll, syncState]
  )

  const axisTrackLength = useCallback(
    (barAxis: ScrollAreaAxis, client: number) => {
      const other = barAxis === 'y' ? stateRef.current.x : stateRef.current.y
      const otherVisible =
        !nativeBars &&
        shouldRenderScrollAreaScrollbar(scrollbar, axis, barAxis === 'y' ? 'x' : 'y', other)
      return scrollAreaTrackLength(client, scrollbarSize, otherVisible)
    },
    [axis, nativeBars, scrollbar, scrollbarSize]
  )

  const startThumbDrag = useCallback(
    (axis: ScrollAreaAxis, event: React.PointerEvent) => {
      const viewport = viewportRef.current
      if (!viewport || event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()
      const axisState = stateRef.current[axis]
      const rtl = axis === 'x' && readInlineDirection(viewport) === 'rtl'
      dragSessionRef.current?.dispose()
      setDraggingAxis(axis)
      let lastDelta = 0
      const updateThumb = ({ deltaX, deltaY }: DocumentDragSessionEvent, ending = false) => {
        const delta = axis === 'y' ? deltaY : rtl ? -deltaX : deltaX
        if (ending && delta === lastDelta) return
        lastDelta = delta
        const clientSize = axis === 'y' ? viewport.clientHeight : viewport.clientWidth
        applyScroll(
          axis,
          computeScrollFromThumbOffset(
            axisState.thumbOffset + delta,
            axisTrackLength(axis, clientSize),
            axisState.thumbSize,
            axis === 'y' ? viewport.scrollHeight : viewport.scrollWidth,
            clientSize
          ),
          ending
        )
      }
      dragSessionRef.current = createDocumentDragSession({
        startX: event.clientX,
        startY: event.clientY,
        ownerDocument: viewport.ownerDocument,
        pointerId: event.pointerId,
        pointerTarget: event.currentTarget,
        lockAxis: axis,
        onMove: updateThumb,
        onEnd: (payload) => {
          if (!payload.cancelled) updateThumb(payload, true)
          setDraggingAxis(null)
          dragSessionRef.current = null
        }
      })
    },
    [applyScroll, axisTrackLength]
  )

  const handleTrackPointerDown = useCallback(
    (axis: ScrollAreaAxis, event: React.PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.dataset.scrollAreaThumb) {
        startThumbDrag(axis, event)
        return
      }
      const viewport = viewportRef.current
      if (!viewport) return
      const rect = event.currentTarget.getBoundingClientRect()
      const rtl = axis === 'x' && readInlineDirection(viewport) === 'rtl'
      const point =
        axis === 'y'
          ? event.clientY - rect.top
          : rtl
            ? rect.right - event.clientX
            : event.clientX - rect.left
      const axisState = stateRef.current[axis]
      const clientSize = axis === 'y' ? viewport.clientHeight : viewport.clientWidth
      applyScroll(
        axis,
        computeScrollFromTrackPoint(
          point,
          axisTrackLength(axis, clientSize),
          axisState.thumbSize,
          axis === 'y' ? viewport.scrollHeight : viewport.scrollWidth,
          clientSize
        )
      )
    },
    [applyScroll, axisTrackLength, startThumbDrag]
  )

  const scrollTo = useCallback(
    (options: ScrollAreaScrollToOptions) => {
      const viewport = viewportRef.current
      if (!viewport) return
      const behavior = options.behavior ?? 'auto'
      if (typeof viewport.scrollTo === 'function') {
        viewport.scrollTo({ top: options.top, left: options.left, behavior })
      } else {
        if (options.top !== undefined) viewport.scrollTop = options.top
        if (options.left !== undefined) viewport.scrollLeft = options.left
      }
      handleScroll()
    },
    [handleScroll]
  )

  const scrollToMarker = useCallback((id: string) => {
    const viewport = viewportRef.current
    if (!viewport) return
    const marker = viewport.querySelector(`[id="${CSS.escape(id)}"]`)
    if (!isHTMLElement(marker)) return
    viewport.scrollTo({
      // offsetTop measures against the offsetParent, not the viewport — a
      // relatively-positioned wrapper breaks it. Rect math is parent-proof.
      top:
        marker.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top +
        viewport.scrollTop -
        viewport.clientTop,
      behavior: scrollAreaMotionBehavior(prefersReducedMotion())
    })
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      scrollTo,
      scrollToMarker,
      scrollToTop: (behavior) => scrollTo({ top: 0, behavior }),
      scrollToBottom: (behavior) =>
        scrollTo({ top: viewportRef.current?.scrollHeight ?? 0, behavior }),
      getViewport: () => viewportRef.current,
      getState: () => stateRef.current
    }),
    [scrollTo, scrollToMarker]
  )

  useEffect(() => {
    const root = rootRef.current as
      (HTMLDivElement & { scrollToMarker?: (id: string) => void }) | null
    if (root) root.scrollToMarker = scrollToMarker
  }, [scrollToMarker])

  useEffect(() => {
    syncState()
    return observeScrollAreaSize([viewportRef.current, contentRef.current], syncState)
  }, [syncState, axis])

  useEffect(
    () => () => {
      dragSessionRef.current?.dispose()
      window.clearTimeout(scrollTimer.current)
    },
    []
  )

  const visibleY = nativeBars
    ? false
    : shouldRenderScrollAreaScrollbar(scrollbar, axis, 'y', state.y)
  const visibleX = nativeBars
    ? false
    : shouldRenderScrollAreaScrollbar(scrollbar, axis, 'x', state.x)
  const overflow =
    (isScrollAreaAxisEnabled(axis, 'y') && state.y.scrollable) ||
    (isScrollAreaAxisEnabled(axis, 'x') && state.x.scrollable)
  const userTabIndex = typeof a11y.tabIndex === 'number' ? a11y.tabIndex : undefined
  const tabIndex = resolveScrollAreaViewportTabIndex({
    overflow,
    userTabIndex
  })
  const named =
    (typeof ariaLabel === 'string' && ariaLabel) ||
    (typeof a11y['aria-label'] === 'string' && (a11y['aria-label'] as string)) ||
    (typeof a11y['aria-labelledby'] === 'string' && (a11y['aria-labelledby'] as string))
  const viewportName = named || (tabIndex === 0 ? labels.ariaLabel : undefined)
  const viewportAria: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(a11y)) {
    if (key === 'tabIndex' || key === 'aria-label' || key === 'aria-labelledby') continue
    viewportAria[key] = value
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const viewport = viewportRef.current
    if (!viewport || !isScrollAreaViewportKeyTarget(event)) return
    const delta = computeScrollAreaKeyboardDelta(
      event.key,
      axis,
      { width: viewport.clientWidth, height: viewport.clientHeight },
      readInlineDirection(viewport)
    )
    if (!delta) return
    event.preventDefault()
    if ('to' in delta) {
      if (delta.axis === 'y') {
        applyScroll('y', delta.to === 'start' ? 0 : viewport.scrollHeight)
      } else {
        applyScroll('x', delta.to === 'start' ? 0 : viewport.scrollWidth)
      }
      return
    }
    if (delta.axis === 'y') applyScroll('y', viewport.scrollTop + delta.delta)
    else {
      const logical =
        logicalInlineScrollPosition(
          viewport.scrollLeft,
          viewport.scrollWidth,
          viewport.clientWidth,
          readInlineDirection(viewport),
          readInlineScrollModel(viewport)
        ) + delta.delta
      applyScroll('x', logical)
    }
  }

  const shadowSides = useMemo(
    () => (shadow ? getScrollAreaShadowSides(state, axis) : []),
    [shadow, state, axis]
  )

  const renderScrollbar = (barAxis: ScrollAreaAxis) => {
    const axisState = barAxis === 'y' ? state.y : state.x
    if (nativeBars || !shouldRenderScrollAreaScrollbar(scrollbar, axis, barAxis, axisState))
      return null
    const otherVisible = barAxis === 'y' ? visibleX : visibleY
    return (
      <div
        className={getScrollAreaScrollbarClasses(barAxis, scrollbarSize, scrollbar)}
        style={getScrollAreaScrollbarPlacementStyle(barAxis, scrollbarSize, otherVisible)}
        data-scroll-area-scrollbar={barAxis}
        data-dragging={draggingAxis === barAxis ? '' : undefined}
        aria-hidden="true"
        onPointerDown={(event) => handleTrackPointerDown(barAxis, event)}
        onWheel={(event) => {
          const viewport = viewportRef.current
          if (!viewport) return
          applyScrollAreaWheel(event.nativeEvent, viewport)
          handleScroll()
        }}>
        <div
          className={getScrollAreaThumbClasses(barAxis, draggingAxis === barAxis)}
          style={getScrollAreaThumbStyle(barAxis, axisState)}
          data-scroll-area-thumb={barAxis}
        />
      </div>
    )
  }

  return (
    <div
      {...(rootRest as React.HTMLAttributes<HTMLDivElement>)}
      ref={rootRef}
      className={classNames(scrollAreaRootClasses, className)}
      data-scroll-area=""
      data-native-bars={nativeBars ? '' : undefined}
      data-scrolling={scrolling ? '' : undefined}>
      <div
        ref={viewportRef}
        className={classNames(
          getScrollAreaViewportClasses(axis, viewportClassName),
          nativeBars ? 'overflow-auto' : undefined,
          !nativeBars && scrollbar !== 'hidden' && measured && overflow
            ? scrollAreaViewportMeasuredClasses
            : undefined
        )}
        style={{
          ...getScrollAreaBoxStyle({ height, maxHeight, width, maxWidth }),
          ...getScrollAreaGutterStyle(scrollbarSize, visibleX, visibleY)
        }}
        {...(viewportAria as React.HTMLAttributes<HTMLDivElement>)}
        tabIndex={tabIndex}
        role={viewportName ? 'region' : undefined}
        aria-label={
          (a11y['aria-label'] as string | undefined) ||
          ariaLabel ||
          (tabIndex === 0 ? labels.ariaLabel : undefined)
        }
        aria-labelledby={a11y['aria-labelledby'] as string | undefined}
        data-scroll-area-viewport=""
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}>
        <div
          ref={contentRef}
          className={getScrollAreaContentClasses(axis)}
          data-scroll-area-content="">
          {children}
        </div>
      </div>
      {shadowSides.map((side) => (
        <div
          key={side}
          className={getScrollAreaShadowClasses(side)}
          style={getScrollAreaShadowStyle(side)}
          data-scroll-area-shadow={side}
          aria-hidden="true"
        />
      ))}
      {renderScrollbar('y')}
      {renderScrollbar('x')}
    </div>
  )
})

ScrollArea.displayName = 'ScrollArea'

export default ScrollArea
