import {
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  PropType
} from 'vue'
import {
  applyScrollAreaWheel,
  classNames,
  coerceClassValue,
  computeScrollAreaKeyboardDelta,
  isScrollAreaAxisEnabled,
  isScrollAreaViewportKeyTarget,
  computeScrollAreaState,
  detectRtlScrollLeftModel,
  computeScrollFromThumbOffset,
  computeScrollFromTrackPoint,
  createDocumentDragSession,
  createEmptyScrollAreaState,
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
  prefersReducedMotion,
  scrollAreaMotionBehavior,
  mergeTigerLocale,
  logicalInlineScrollPosition,
  observeScrollAreaSize,
  physicalInlineScrollFromLogical,
  readInlineDirection,
  readScrollAreaMetrics,
  resolveScrollAreaViewportTabIndex,
  scrollAreaRootClasses,
  scrollAreaViewportMeasuredClasses,
  shouldRenderScrollAreaScrollbar,
  SCROLL_AREA_MIN_THUMB_SIZE,
  isHTMLElement,
  type DocumentDragSession,
  type DocumentDragSessionEvent,
  type ScrollAreaAxis,
  type ScrollAreaDirection,
  type ScrollAreaInstance,
  type ScrollAreaProps as CoreScrollAreaProps,
  type ScrollAreaScrollbarSize,
  type ScrollAreaScrollbarVisibility,
  type ScrollAreaScrollToOptions,
  type RtlScrollLeftModel,
  type ScrollAreaState,
  type TigerLocale,
  type StyleValue
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export interface VueScrollAreaProps extends CoreScrollAreaProps {}

export type ScrollAreaProps = VueScrollAreaProps

export type { ScrollAreaInstance }

function readScrollAreaTabIndex(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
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

export const ScrollArea = defineComponent({
  name: 'TigerScrollArea',
  inheritAttrs: false,
  props: {
    axis: {
      type: String as PropType<ScrollAreaDirection>,
      default: 'vertical' as ScrollAreaDirection
    },
    nativeBars: {
      type: Boolean,
      default: false
    },
    scrollbar: {
      type: String as PropType<ScrollAreaScrollbarVisibility>,
      default: 'auto' as ScrollAreaScrollbarVisibility
    },
    scrollbarSize: {
      type: String as PropType<ScrollAreaScrollbarSize>,
      default: 'md' as ScrollAreaScrollbarSize
    },
    shadow: { type: Boolean, default: false },
    minThumbSize: { type: Number, default: SCROLL_AREA_MIN_THUMB_SIZE },
    height: { type: [Number, String] as PropType<number | string>, default: undefined },
    maxHeight: { type: [Number, String] as PropType<number | string>, default: undefined },
    width: { type: [Number, String] as PropType<number | string>, default: undefined },
    maxWidth: { type: [Number, String] as PropType<number | string>, default: undefined },
    ariaLabel: { type: String, default: undefined },
    className: { type: String, default: undefined },
    viewportClassName: { type: String, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined }
  },
  emits: ['scroll'],
  setup(props, { slots, emit, attrs, expose }) {
    const viewportRef = ref<HTMLElement | null>(null)
    const contentRef = ref<HTMLElement | null>(null)
    const scrollState = shallowRef<ScrollAreaState>(createEmptyScrollAreaState())
    const measured = ref(false)
    const draggingAxis = ref<ScrollAreaAxis | null>(null)
    const scrolling = ref(false)
    let dragSession: DocumentDragSession | null = null
    let stopObserving: (() => void) | null = null
    let scrollTimer = 0
    const config = useTigerConfig()
    const labels = computed(() =>
      getScrollAreaLabels(mergeTigerLocale(config.value.locale, props.locale))
    )

    function readInlineScrollModel(viewport: HTMLElement): RtlScrollLeftModel | undefined {
      if (readInlineDirection(viewport) !== 'rtl') return undefined
      return detectRtlScrollLeftModel(viewport.ownerDocument)
    }

    function syncState(): void {
      const viewport = viewportRef.value
      if (!viewport) return
      const metrics = readScrollAreaMetrics(viewport)
      const inlineDirection = readInlineDirection(viewport)
      const inlineModel = readInlineScrollModel(viewport)
      const base = computeScrollAreaState(metrics, props.minThumbSize, inlineDirection, inlineModel)
      const visibleY =
        !props.nativeBars &&
        shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, 'y', base.y)
      const visibleX =
        !props.nativeBars &&
        shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, 'x', base.x)
      const next =
        visibleX && visibleY
          ? computeScrollAreaState(metrics, props.minThumbSize, inlineDirection, inlineModel, {
              size: props.scrollbarSize,
              x: true,
              y: true
            })
          : base
      if (!isSameScrollAreaState(scrollState.value, next)) {
        scrollState.value = next
      }
      measured.value = true
    }

    function axisTrackLength(axis: ScrollAreaAxis, client: number): number {
      const other = axis === 'y' ? scrollState.value.x : scrollState.value.y
      const otherVisible =
        !props.nativeBars &&
        shouldRenderScrollAreaScrollbar(
          props.scrollbar,
          props.axis,
          axis === 'y' ? 'x' : 'y',
          other
        )
      return scrollAreaTrackLength(client, props.scrollbarSize, otherVisible)
    }

    function handleScroll(): void {
      const viewport = viewportRef.value
      if (!viewport) return
      syncState()
      scrolling.value = true
      window.clearTimeout(scrollTimer)
      scrollTimer = window.setTimeout(() => {
        scrolling.value = false
      }, 600)
      emit('scroll', {
        scrollTop: viewport.scrollTop,
        scrollLeft: viewport.scrollLeft,
        state: scrollState.value
      })
    }

    function applyScroll(axis: ScrollAreaAxis, logical: number, ending = false): void {
      const viewport = viewportRef.value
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
    }

    function startThumbDrag(axis: ScrollAreaAxis, event: PointerEvent): void {
      const viewport = viewportRef.value
      if (!viewport || event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()
      const axisState = scrollState.value[axis]
      const rtl = axis === 'x' && readInlineDirection(viewport) === 'rtl'
      dragSession?.dispose()
      draggingAxis.value = axis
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
      dragSession = createDocumentDragSession({
        startX: event.clientX,
        startY: event.clientY,
        ownerDocument: viewport.ownerDocument,
        pointerId: event.pointerId,
        pointerTarget: event.currentTarget instanceof Element ? event.currentTarget : null,
        lockAxis: axis,
        onMove: updateThumb,
        onEnd: (payload) => {
          if (!payload.cancelled) updateThumb(payload, true)
          draggingAxis.value = null
          dragSession = null
        }
      })
    }

    function handleTrackPointerDown(axis: ScrollAreaAxis, event: PointerEvent): void {
      const target = event.target as HTMLElement | null
      if (target?.dataset.scrollAreaThumb) {
        startThumbDrag(axis, event)
        return
      }
      const viewport = viewportRef.value
      if (!viewport) return
      const track = event.currentTarget as HTMLElement
      const rect = track.getBoundingClientRect()
      const rtl = axis === 'x' && readInlineDirection(viewport) === 'rtl'
      const point =
        axis === 'y'
          ? event.clientY - rect.top
          : rtl
            ? rect.right - event.clientX
            : event.clientX - rect.left
      const axisState = scrollState.value[axis]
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
    }

    function scrollTo(options: ScrollAreaScrollToOptions): void {
      const viewport = viewportRef.value
      if (!viewport) return
      const behavior = options.behavior ?? 'auto'
      if (typeof viewport.scrollTo === 'function') {
        viewport.scrollTo({ top: options.top, left: options.left, behavior })
      } else {
        if (options.top !== undefined) viewport.scrollTop = options.top
        if (options.left !== undefined) viewport.scrollLeft = options.left
      }
      handleScroll()
    }

    onMounted(() => {
      syncState()
      stopObserving = observeScrollAreaSize([viewportRef.value, contentRef.value], syncState)
    })
    onBeforeUnmount(() => {
      dragSession?.dispose()
      stopObserving?.()
      window.clearTimeout(scrollTimer)
    })
    watch(
      () => [
        props.axis,
        props.minThumbSize,
        props.nativeBars,
        props.scrollbar,
        props.scrollbarSize
      ],
      () => {
        void nextTick(syncState)
      }
    )

    const scrollToMarker = (id: string) => {
      const viewport = viewportRef.value
      if (!viewport) return
      const marker = viewport.querySelector(`[id="${CSS.escape(id)}"]`)
      if (!isHTMLElement(marker)) return
      // offsetTop measures against the offsetParent, not the viewport — a
      // relatively-positioned wrapper breaks it. Rect math is parent-proof.
      const top =
        marker.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top +
        viewport.scrollTop -
        viewport.clientTop
      viewport.scrollTo({
        top,
        behavior: scrollAreaMotionBehavior(prefersReducedMotion())
      })
    }

    expose({
      scrollTo,
      scrollToTop: (behavior?: ScrollAreaScrollToOptions['behavior']) =>
        scrollTo({ top: 0, behavior }),
      scrollToBottom: (behavior?: ScrollAreaScrollToOptions['behavior']) =>
        scrollTo({ top: viewportRef.value?.scrollHeight ?? 0, behavior }),
      getViewport: () => viewportRef.value,
      getState: () => scrollState.value
    } satisfies ScrollAreaInstance)

    function renderScrollbar(axis: ScrollAreaAxis) {
      const axisState = scrollState.value[axis]
      if (
        props.nativeBars ||
        !shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, axis, axisState)
      ) {
        return null
      }
      const otherVisible =
        axis === 'y'
          ? shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, 'x', scrollState.value.x)
          : shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, 'y', scrollState.value.y)
      return h(
        'div',
        {
          key: `scrollbar-${axis}`,
          class: getScrollAreaScrollbarClasses(axis, props.scrollbarSize, props.scrollbar),
          style: getScrollAreaScrollbarPlacementStyle(axis, props.scrollbarSize, otherVisible),
          'data-scroll-area-scrollbar': axis,
          'data-dragging': draggingAxis.value === axis ? '' : undefined,
          'aria-hidden': 'true',
          onPointerdown: (event: PointerEvent) => handleTrackPointerDown(axis, event),
          onWheel: (event: WheelEvent) => {
            const viewport = viewportRef.value
            if (!viewport) return
            applyScrollAreaWheel(event, viewport)
            handleScroll()
          }
        },
        [
          h('div', {
            class: getScrollAreaThumbClasses(axis, draggingAxis.value === axis),
            style: getScrollAreaThumbStyle(axis, axisState),
            'data-scroll-area-thumb': axis
          })
        ]
      )
    }

    return () => {
      const visibleY =
        !props.nativeBars &&
        shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, 'y', scrollState.value.y)
      const visibleX =
        !props.nativeBars &&
        shouldRenderScrollAreaScrollbar(props.scrollbar, props.axis, 'x', scrollState.value.x)
      const overflow =
        (isScrollAreaAxisEnabled(props.axis, 'y') && scrollState.value.y.scrollable) ||
        (isScrollAreaAxisEnabled(props.axis, 'x') && scrollState.value.x.scrollable)
      const userTabIndex = readScrollAreaTabIndex(attrs.tabindex ?? attrs.tabIndex)
      const tabIndex = resolveScrollAreaViewportTabIndex({
        overflow,
        userTabIndex
      })
      const labelledBy = (attrs['aria-labelledby'] as string | undefined) || undefined
      const attrLabel = (attrs['aria-label'] as string | undefined) || props.ariaLabel
      const viewportName =
        attrLabel || labelledBy || (tabIndex === 0 ? labels.value.ariaLabel : undefined)
      const {
        class: attrClass,
        style: attrStyle,
        tabindex: _t,
        tabIndex: _t2,
        ...rootAttrs
      } = attrs as Record<string, unknown>
      const shadows = props.shadow ? getScrollAreaShadowSides(scrollState.value, props.axis) : []

      const restRoot: Record<string, unknown> = {}
      const restA11y: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(rootAttrs)) {
        if (key.startsWith('aria-')) restA11y[key] = value
        else restRoot[key] = value
      }

      return h(
        'div',
        {
          ...restRoot,
          class: classNames(scrollAreaRootClasses, props.className, coerceClassValue(attrClass)),
          ...styleProp(attrStyle as StyleValue | undefined),
          'data-scroll-area': '',
          'data-native-bars': props.nativeBars ? '' : undefined,
          ref: (el: unknown) => {
            if (el instanceof HTMLElement) {
              ;(el as HTMLElement & { scrollToMarker?: (id: string) => void }).scrollToMarker =
                scrollToMarker
            }
          },
          'data-scrolling': scrolling.value ? '' : undefined
        },
        [
          h(
            'div',
            {
              ref: viewportRef,
              class: classNames(
                getScrollAreaViewportClasses(props.axis, props.viewportClassName),
                props.nativeBars ? 'overflow-auto' : undefined,
                !props.nativeBars && props.scrollbar !== 'hidden' && measured.value && overflow
                  ? scrollAreaViewportMeasuredClasses
                  : undefined
              ),
              ...styleProp({
                ...getScrollAreaBoxStyle(props),
                ...getScrollAreaGutterStyle(props.scrollbarSize, visibleX, visibleY)
              }),
              ...restA11y,
              tabindex: tabIndex,
              role: viewportName ? 'region' : undefined,
              'aria-label': attrLabel || (tabIndex === 0 ? labels.value.ariaLabel : undefined),
              'aria-labelledby': labelledBy,
              'data-scroll-area-viewport': '',
              onScroll: handleScroll,
              onKeydown: (event: KeyboardEvent) => {
                const viewport = viewportRef.value
                if (!viewport || !isScrollAreaViewportKeyTarget(event)) return
                const delta = computeScrollAreaKeyboardDelta(
                  event.key,
                  props.axis,
                  { width: viewport.clientWidth, height: viewport.clientHeight },
                  readInlineDirection(viewport)
                )
                if (!delta) return
                event.preventDefault()
                if ('to' in delta) {
                  applyScroll(
                    delta.axis,
                    delta.to === 'start'
                      ? 0
                      : delta.axis === 'y'
                        ? viewport.scrollHeight
                        : viewport.scrollWidth
                  )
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
            },
            [
              h(
                'div',
                {
                  ref: contentRef,
                  class: getScrollAreaContentClasses(props.axis),
                  'data-scroll-area-content': ''
                },
                slots.default?.()
              )
            ]
          ),
          ...shadows.map((side) =>
            h('div', {
              key: `shadow-${side}`,
              class: getScrollAreaShadowClasses(side),
              style: getScrollAreaShadowStyle(side),
              'data-scroll-area-shadow': side,
              'aria-hidden': 'true'
            })
          ),
          renderScrollbar('y'),
          renderScrollbar('x')
        ]
      )
    }
  }
})

export default ScrollArea
