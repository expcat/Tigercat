import {
  defineComponent,
  computed,
  ref,
  shallowRef,
  triggerRef,
  watch,
  PropType,
  h,
  onMounted,
  onBeforeUnmount,
  useId
} from 'vue'
import {
  acquireOverlayZ,
  classNames,
  coerceClassValue,
  drawerFollowDistance,
  drawerFollowTransform,
  drawerPushOffset,
  drawerResizeDelta,
  drawerShowsMask,
  prefersReducedMotion,
  registerDrawerLayer,
  subscribeDrawerLayers,
  resolveSheetReducedMotion,
  resolveSheetRelease,
  getDrawerLabels,
  mergeTigerLocale,
  mergeStyleValues,
  getDrawerMaskClasses,
  getDrawerContainerClasses,
  type TigerLocale,
  type TigerLocaleDrawer,
  getDrawerPanelClasses,
  getDrawerHeaderClasses,
  getDrawerBodyClasses,
  getDrawerFooterClasses,
  getDrawerCloseButtonClasses,
  getDrawerTitleClasses,
  getResizeKeyboardDelta,
  getGestureTouchPoint,
  resolveSwipeGesture,
  shouldRenderOverlay,
  isOverlayVisuallyHidden,
  whenOverlayTransitionEnds,
  isDrawerMobileFullscreen,
  canStartOverlaySwipeClose,
  OVERLAY_SWIPE_HANDLE_ATTR,
  resolveDrawerPlacement,
  getDrawerSwipeCloseDirection,
  shouldCloseOnMaskClick,
  type GesturePoint,
  type DrawerPlacement,
  type DrawerSize,
  type StyleValue,
  OVERLAY_Z_INDEX,
  isHTMLElement
} from '@expcat/tigercat-core'
import {
  closeIconViewBox,
  closeIconPathD,
  closeIconPathStrokeLinecap,
  closeIconPathStrokeLinejoin,
  closeIconPathStrokeWidth
} from '@expcat/tigercat-core/icons/common'
import { renderVueOverlayOutlet } from '../utils/overlay-outlet'
import {
  useVueBodyScrollLock,
  useVueEscapeKey,
  useVueFocusTrap,
  useVueOverlayPortalTarget
} from '../utils/overlay'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export interface VueDrawerProps {
  open?: boolean
  placement?: DrawerPlacement
  size?: DrawerSize
  width?: string | number
  title?: string
  closable?: boolean
  mask?: boolean
  maskClosable?: boolean
  keyboard?: boolean
  zIndex?: number
  className?: string
  bodyClassName?: string
  bodyPadding?: boolean
  destroyOnClose?: boolean
  fullscreenOnMobile?: boolean
  panelStyle?: StyleValue
  closeAriaLabel?: string
  initialFocus?: string
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleDrawer>
  resizable?: boolean
}

export type DrawerProps = VueDrawerProps

export const Drawer = defineComponent({
  name: 'TigerDrawer',
  inheritAttrs: false,
  props: {
    /**
     * Whether the drawer is open
     * @default false
     */
    open: {
      type: Boolean,
      default: false
    },
    /**
     * Drawer placement
     * @default 'right'
     */
    placement: {
      type: String as PropType<DrawerPlacement>,
      default: 'right' as DrawerPlacement
    },
    /**
     * Drawer size
     * @default 'md'
     */
    size: {
      type: String as PropType<DrawerSize>,
      default: 'md' as DrawerSize
    },
    /**
     * Custom width/height (overrides size)
     */
    width: {
      type: [String, Number] as PropType<string | number>,
      default: undefined
    },
    /**
     * Drawer title
     */
    title: {
      type: String,
      default: undefined
    },
    /**
     * Whether to show close button
     * @default true
     */
    closable: {
      type: Boolean,
      default: true
    },
    /**
     * Whether to show mask/backdrop
     * @default true
     */
    mask: {
      type: Boolean,
      default: true
    },
    /**
     * Whether clicking mask closes the drawer
     * @default true
     */
    maskClosable: {
      type: Boolean,
      default: true
    },
    /**
     * Whether Escape closes the drawer
     * @default true
     */
    keyboard: {
      type: Boolean,
      default: true
    },
    /**
     * z-index of the drawer
     * @default 1000
     */
    zIndex: {
      type: Number,
      default: undefined
    },
    resizable: {
      type: Boolean,
      default: false
    },
    /**
     * Additional CSS class for the drawer panel.
     */
    className: {
      type: String,
      default: undefined
    },
    initialFocus: {
      type: String,
      default: undefined
    },
    /**
     * Additional CSS class for the drawer body
     */
    bodyClassName: {
      type: String,
      default: undefined
    },
    /**
     * `false` removes the default body padding.
     */
    bodyPadding: {
      type: Boolean,
      default: undefined
    },
    /**
     * Whether to destroy content on close
     * @default false
     */
    destroyOnClose: {
      type: Boolean,
      default: false
    },

    /**
     * Whether the drawer panel should become fullscreen on mobile viewports.
     * @default true
     */
    fullscreenOnMobile: {
      type: Boolean,
      default: true
    },

    /**
     * Custom inline style for drawer panel.
     */
    panelStyle: {
      type: [String, Object, Array] as PropType<StyleValue>,
      default: undefined
    },

    /**
     * Close button aria-label. Defaults to locale.drawer.closeAriaLabel (en-US Close).
     */
    closeAriaLabel: {
      type: String,
      default: undefined
    },

    /**
     * Locale overrides for common texts
     */
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },

    /**
     * Flat custom-text overrides for single-language use (no i18n needed).
     */
    labels: {
      type: Object as PropType<Partial<TigerLocaleDrawer>>,
      default: undefined
    }
  },
  emits: ['update:open', 'close', 'after-enter', 'after-close'],
  setup(props, { slots, emit, attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const drawerLabels = computed(() =>
      getDrawerLabels(mergedLocale.value, {
        ...props.labels,
        ...(props.closeAriaLabel ? { closeAriaLabel: props.closeAriaLabel } : {})
      })
    )

    const instanceId = ref(`tiger-drawer-${useId()}`)
    const hasOpened = ref(props.open)
    const leaving = ref(false)

    const { anchorRef, target: portalTarget } = useVueOverlayPortalTarget('viewport')
    // Without an outlet the server renders the layer in place. Until mounted,
    // a hydration renders the same structure; the next render moves the layer
    // into its target.
    const mounted = ref(false)
    onMounted(() => {
      mounted.value = true
    })
    const dialogRef = ref<HTMLElement | null>(null)
    const rootRef = ref<HTMLElement | null>(null)
    const closeButtonRef = ref<HTMLButtonElement | null>(null)
    const bodyRef = ref<HTMLElement | null>(null)
    let touchStartPoint: GesturePoint | null = null
    let touchCurrentPoint: GesturePoint | null = null
    let swipeAllowed = false
    const writingDirection = computed<'ltr' | 'rtl'>(() =>
      mergedLocale.value?.direction === 'rtl' ? 'rtl' : 'ltr'
    )
    const resolvedPlacement = computed(() =>
      resolveDrawerPlacement(props.placement, writingDirection.value)
    )
    const layerId = shallowRef<number | null>(null)
    const stackedZ = ref<number | undefined>(undefined)
    let releaseOverlayZ: (() => void) | undefined
    let releaseDrawerLayer: (() => void) | undefined

    const releaseStack = () => {
      releaseOverlayZ?.()
      releaseOverlayZ = undefined
      releaseDrawerLayer?.()
      releaseDrawerLayer = undefined
      layerId.value = null
    }

    // The server renders the static fallbacks (OVERLAY_Z_INDEX, null layerId):
    // registration would never be released, as renderToString does not unmount,
    // and the registry must not grow per request. Register after the first
    // client render so hydration matches the server markup, then whenever the
    // inputs change. The layer re-renders with its stacked z-index and mask.
    const syncStack = () => {
      releaseStack()
      if (!props.open) return
      if (props.zIndex === undefined) {
        const layer = acquireOverlayZ()
        stackedZ.value = layer.zIndex
        releaseOverlayZ = layer.release
      } else {
        stackedZ.value = props.zIndex
      }
      const registered = registerDrawerLayer(resolvedPlacement.value)
      layerId.value = registered.id
      const unsubscribe = subscribeDrawerLayers(() => triggerRef(layerId))
      releaseDrawerLayer = () => {
        unsubscribe()
        registered.release()
      }
    }

    watch(() => [props.open, resolvedPlacement.value, props.zIndex], syncStack)
    onMounted(syncStack)
    onBeforeUnmount(releaseStack)

    const titleId = computed(() => `${instanceId.value}-title`)

    const shouldRender = computed(() =>
      shouldRenderOverlay({
        open: props.open,
        hasOpened: hasOpened.value,
        leaving: leaving.value,
        destroyOnClose: props.destroyOnClose
      })
    )

    const handleClose = () => {
      emit('update:open', false)
      emit('close')
    }

    const handleMaskClick = (event: MouseEvent) => {
      if (shouldCloseOnMaskClick(event, props.maskClosable)) {
        handleClose()
      }
    }

    const callAttrHandler = (name: string, event: TouchEvent) => {
      const handler = attrs[name]
      if (typeof handler === 'function') handler(event)
    }

    const sheetOffset = ref(0)
    const resizedLength = ref<number | null>(null)
    const measuredLength = ref(80)
    const maxResizeLength = ref(80)
    const resizing = ref(false)
    let stopResize: (() => void) | null = null
    watch([() => props.open, () => props.resizable, resolvedPlacement], () => stopResize?.())
    onBeforeUnmount(() => stopResize?.())
    const readResizeLength = () =>
      resizedLength.value ??
      (resolvedPlacement.value === 'left' || resolvedPlacement.value === 'right'
        ? (dialogRef.value?.offsetWidth ?? 320)
        : (dialogRef.value?.offsetHeight ?? 240))
    const measureResizeRange = () => {
      const root = rootRef.value
      const viewport = root?.ownerDocument.defaultView
      const isHorizontal = resolvedPlacement.value === 'left' || resolvedPlacement.value === 'right'
      const maximum = Math.max(
        80,
        isHorizontal
          ? root?.clientWidth || viewport?.innerWidth || 0
          : root?.clientHeight || viewport?.innerHeight || 0
      )
      const current = Math.min(maximum, Math.max(80, readResizeLength()))
      maxResizeLength.value = maximum
      measuredLength.value = current
      if (resizedLength.value != null) resizedLength.value = current
    }
    watch(
      [
        rootRef,
        dialogRef,
        () => props.open,
        () => props.resizable,
        () => props.width,
        resolvedPlacement
      ],
      (_next, _previous, onCleanup) => {
        if (!props.open || !props.resizable) return
        measureResizeRange()
        const viewport = rootRef.value?.ownerDocument.defaultView
        viewport?.addEventListener('resize', measureResizeRange)
        onCleanup(() => viewport?.removeEventListener('resize', measureResizeRange))
      },
      { flush: 'post' }
    )
    const swipeFollowOptions = () => ({
      direction: writingDirection.value,
      fullscreen: isDrawerMobileFullscreen({
        fullscreenOnMobile: props.fullscreenOnMobile,
        viewportWidth: window.innerWidth
      })
    })
    const resetTouchGesture = () => {
      touchStartPoint = null
      touchCurrentPoint = null
      swipeAllowed = false
      sheetOffset.value = 0
    }

    const handleTouchStart = (event: TouchEvent) => {
      callAttrHandler('onTouchstart', event)
      if (!props.open) return
      swipeAllowed = canStartOverlaySwipeClose({
        target: event.target,
        scrollContainer: bodyRef.value,
        closeDirection: getDrawerSwipeCloseDirection({
          placement: resolvedPlacement.value,
          direction: writingDirection.value,
          fullscreen: isDrawerMobileFullscreen({
            fullscreenOnMobile: props.fullscreenOnMobile,
            viewportWidth: window.innerWidth
          })
        })
      })
      const point = getGestureTouchPoint(event.touches)
      touchStartPoint = point
      touchCurrentPoint = point
    }

    const handleTouchMove = (event: TouchEvent) => {
      callAttrHandler('onTouchmove', event)
      if (!touchStartPoint) return

      const point = getGestureTouchPoint(event.touches)
      if (point && touchStartPoint && swipeAllowed) {
        touchCurrentPoint = point
        sheetOffset.value = drawerFollowDistance(
          resolvedPlacement.value,
          point.x - touchStartPoint.x,
          point.y - touchStartPoint.y,
          swipeFollowOptions()
        )
      } else if (point) {
        touchCurrentPoint = point
      }
    }

    const handleTouchEnd = (event: TouchEvent) => {
      callAttrHandler('onTouchend', event)
      const gesture = resolveSwipeGesture(
        touchStartPoint,
        getGestureTouchPoint(event.changedTouches) ?? touchCurrentPoint,
        { minDistance: 48, minVelocity: 0.15 }
      )

      const allowed = swipeAllowed
      const follow = swipeFollowOptions()
      const distance =
        sheetOffset.value ||
        (gesture
          ? drawerFollowDistance(resolvedPlacement.value, gesture.deltaX, gesture.deltaY, follow)
          : 0)
      const closeDirection = getDrawerSwipeCloseDirection({
        placement: resolvedPlacement.value,
        direction: follow.direction,
        fullscreen: follow.fullscreen
      })
      const size =
        closeDirection === 'up' || closeDirection === 'down'
          ? (dialogRef.value?.offsetHeight ?? 0)
          : (dialogRef.value?.offsetWidth ?? 0)
      resetTouchGesture()

      if (!allowed) return
      const release = resolveSheetRelease(distance, size)
      const motion = resolveSheetReducedMotion(release, prefersReducedMotion())
      if (motion === 'close') handleClose()
    }

    const handleTouchCancel = (event: TouchEvent) => {
      callAttrHandler('onTouchcancel', event)
      resetTouchGesture()
    }

    const overlayOpen = computed(() => props.open)
    let cleanupEscape: (() => void) | undefined

    useVueBodyScrollLock(overlayOpen)
    const focusTarget = ref<HTMLElement | null>(null)
    watch(
      [() => props.open, () => props.initialFocus, dialogRef],
      () => {
        const root = dialogRef.value
        const found = props.initialFocus && root ? root.querySelector(props.initialFocus) : null
        focusTarget.value = isHTMLElement(found) ? found : root
      },
      { flush: 'post', immediate: true }
    )
    useVueFocusTrap({
      enabled: overlayOpen,
      containerRef: rootRef,
      inert: true,
      autoFocus: true,
      initialFocusRef: focusTarget,
      sharedScrollLock: true
    })

    onMounted(() => {
      cleanupEscape = useVueEscapeKey({
        enabled: overlayOpen,
        onEscape: () => {
          if (props.keyboard) handleClose()
        },
        layerRef: rootRef
      })
    })

    onBeforeUnmount(() => {
      cleanupEscape?.()
    })

    watch(
      () => props.open,
      (nextVisible, prevVisible, onCleanup) => {
        if (nextVisible) {
          hasOpened.value = true
          leaving.value = false
          return
        }
        if (prevVisible !== true) return
        leaving.value = true
        onCleanup(
          whenOverlayTransitionEnds(dialogRef.value, () => {
            leaving.value = false
            emit('after-close')
          })
        )
      },
      { immediate: true }
    )

    watch(
      [() => props.open, dialogRef],
      ([open, element], _previous, onCleanup) => {
        if (!open || !element) return
        onCleanup(whenOverlayTransitionEnds(element, () => emit('after-enter')))
      },
      { flush: 'post' }
    )

    return () => {
      const anchor = h('span', { ref: anchorRef, hidden: true })
      if (!shouldRender.value) return anchor

      const forwardedAttrs = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')
      )

      const ariaLabelledbyFromAttrs =
        typeof attrs['aria-labelledby'] === 'string'
          ? (attrs['aria-labelledby'] as string)
          : undefined

      const hasTitle = Boolean(props.title || slots.header)
      const ariaLabelledby = ariaLabelledbyFromAttrs ?? (hasTitle ? titleId.value : undefined)
      const ariaLabelFromAttrs =
        typeof attrs['aria-label'] === 'string' ? (attrs['aria-label'] as string) : undefined
      const ariaLabel =
        ariaLabelFromAttrs ?? (hasTitle ? undefined : drawerLabels.value.dialogAriaLabel)
      const bodyId = `${instanceId.value}-body`
      const overlayHostId = `${instanceId.value}-overlay-host`

      const containerClasses = getDrawerContainerClasses()

      const maskClasses = getDrawerMaskClasses(props.open)

      const panelClasses = classNames(
        getDrawerPanelClasses(
          resolvedPlacement.value,
          props.open,
          props.size,
          props.fullscreenOnMobile
        ),
        'flex flex-col',
        props.className,

        coerceClassValue(attrs.class)
      )

      const isHorizontal = resolvedPlacement.value === 'left' || resolvedPlacement.value === 'right'
      const widthStyle = props.width
        ? {
            [isHorizontal ? 'width' : 'height']:
              typeof props.width === 'number' ? `${props.width}px` : props.width
          }
        : undefined
      const push =
        layerId.value == null
          ? { x: 0, y: 0 }
          : drawerPushOffset(layerId.value, resolvedPlacement.value)
      const follow =
        sheetOffset.value > 0
          ? drawerFollowTransform(resolvedPlacement.value, sheetOffset.value, swipeFollowOptions())
          : ''
      const transform = [push.x || push.y ? `translate(${push.x}px, ${push.y}px)` : '', follow]
        .filter(Boolean)
        .join(' ')
      const lengthStyle =
        resizedLength.value != null
          ? {
              [isHorizontal ? 'width' : 'height']: `${resizedLength.value}px`
            }
          : undefined
      const motionStyle =
        sheetOffset.value > 0 || resizing.value ? { transitionDuration: '0ms' } : undefined
      const mergedStyle = mergeStyleValues(
        attrs.style,
        props.panelStyle,
        widthStyle,
        lengthStyle,
        transform ? { transform } : undefined,
        motionStyle
      )

      const headerClasses = getDrawerHeaderClasses()
      const bodyClasses = getDrawerBodyClasses(props.bodyClassName, props.bodyPadding)
      const footerClasses = getDrawerFooterClasses()
      const closeButtonClasses = getDrawerCloseButtonClasses()
      const titleClasses = getDrawerTitleClasses()

      const resolvedCloseAriaLabel = drawerLabels.value.closeAriaLabel

      const closeIcon = h(
        'svg',
        {
          class: 'w-5 h-5',
          fill: 'none',
          stroke: 'currentColor',
          viewBox: closeIconViewBox,
          xmlns: 'http://www.w3.org/2000/svg',
          'aria-hidden': 'true',
          focusable: 'false'
        },
        [
          h('path', {
            'stroke-linecap': closeIconPathStrokeLinecap,
            'stroke-linejoin': closeIconPathStrokeLinejoin,
            'stroke-width': closeIconPathStrokeWidth,
            d: closeIconPathD
          })
        ]
      )

      const header =
        props.title || slots.header || props.closable
          ? h('div', { class: headerClasses, [OVERLAY_SWIPE_HANDLE_ATTR]: '' }, [
              slots.header
                ? h('div', { id: titleId.value, class: titleClasses }, slots.header())
                : props.title
                  ? h('h3', { id: titleId.value, class: titleClasses }, props.title)
                  : null,
              props.closable
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: closeButtonClasses,
                      onClick: handleClose,
                      'aria-label': resolvedCloseAriaLabel,
                      ref: closeButtonRef
                    },
                    closeIcon
                  )
                : null
            ])
          : null

      const body = slots.default
        ? h(
            'div',
            { class: bodyClasses, ref: bodyRef, id: bodyId, 'data-tiger-drawer-body': '' },
            slots.default()
          )
        : null

      const footer = slots.footer ? h('div', { class: footerClasses }, slots.footer()) : null

      const mask =
        props.mask && layerId.value != null && drawerShowsMask(layerId.value, true)
          ? h('div', {
              class: maskClasses,
              onClick: handleMaskClick,
              'aria-hidden': 'true',
              'data-tiger-drawer-mask': ''
            })
          : null

      const panel = h(
        'div',
        {
          ...(forwardedAttrs as Record<string, unknown>),
          class: panelClasses,
          ...styleProp(mergedStyle),
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': ariaLabelledby,
          'aria-label': ariaLabel,
          'aria-describedby': attrs['aria-describedby'] ?? (slots.default ? bodyId : undefined),
          'aria-owns': overlayHostId,
          tabindex: -1,
          ref: dialogRef,
          onTouchstart: handleTouchStart,
          onTouchmove: handleTouchMove,
          onTouchend: handleTouchEnd,
          onTouchcancel: handleTouchCancel,
          'data-tiger-drawer': ''
        },
        [
          header,
          body,
          footer,
          props.resizable
            ? h('div', {
                'data-tiger-drawer-resize': '',
                role: 'separator',
                tabindex: 0,
                'aria-valuemin': 80,
                'aria-valuenow': Math.round(resizedLength.value ?? measuredLength.value),
                'aria-valuemax': Math.round(maxResizeLength.value),
                'aria-orientation': isHorizontal ? 'vertical' : 'horizontal',
                'aria-label': drawerLabels.value.resizeAriaLabel,
                onFocus: measureResizeRange,
                onKeydown: (event: KeyboardEvent) => {
                  const step = getResizeKeyboardDelta(event.key)
                  if (!step) return
                  const delta = drawerResizeDelta(resolvedPlacement.value, step.deltaX, step.deltaY)
                  if (!delta) return
                  event.preventDefault()
                  resizedLength.value = Math.min(
                    maxResizeLength.value,
                    Math.max(80, readResizeLength() + delta)
                  )
                },
                style: {
                  position: 'absolute',
                  touchAction: 'none',
                  ...(resolvedPlacement.value === 'right'
                    ? { left: '0', top: '0', bottom: '0', width: '8px', cursor: 'ew-resize' }
                    : resolvedPlacement.value === 'left'
                      ? { right: '0', top: '0', bottom: '0', width: '8px', cursor: 'ew-resize' }
                      : resolvedPlacement.value === 'bottom'
                        ? { top: '0', left: '0', right: '0', height: '8px', cursor: 'ns-resize' }
                        : {
                            bottom: '0',
                            left: '0',
                            right: '0',
                            height: '8px',
                            cursor: 'ns-resize'
                          })
                },
                onPointerdown: (event: PointerEvent) => {
                  if (event.button !== 0) return
                  event.preventDefault()
                  stopResize?.()
                  resizing.value = true
                  const { pointerId } = event
                  const startX = event.clientX
                  const startY = event.clientY
                  const start = readResizeLength()
                  let lastDelta = 0
                  const move = (pointer: PointerEvent) => {
                    if (pointer.pointerId !== pointerId) return
                    const delta = drawerResizeDelta(
                      resolvedPlacement.value,
                      pointer.clientX - startX,
                      pointer.clientY - startY
                    )
                    if (pointer.type === 'pointerup' && delta === lastDelta) return
                    lastDelta = delta
                    resizedLength.value = Math.min(
                      maxResizeLength.value,
                      Math.max(80, start + delta)
                    )
                  }
                  const end = (pointer: PointerEvent) => {
                    if (pointer.pointerId !== pointerId) return
                    if (pointer.type === 'pointerup') move(pointer)
                    stopResize?.()
                  }
                  stopResize = () => {
                    stopResize = null
                    resizing.value = false
                    window.removeEventListener('pointermove', move)
                    window.removeEventListener('pointerup', end)
                    window.removeEventListener('pointercancel', end)
                  }
                  window.addEventListener('pointermove', move)
                  window.addEventListener('pointerup', end)
                  window.addEventListener('pointercancel', end)
                }
              })
            : null
        ]
      )

      const root = h(
        'div',
        {
          class: containerClasses,
          ref: rootRef,
          style: { zIndex: stackedZ.value ?? OVERLAY_Z_INDEX.modal },
          hidden: isOverlayVisuallyHidden(props.open, leaving.value),
          'aria-hidden': !props.open ? 'true' : undefined,
          'data-tiger-overlay-layer': '',
          'data-tiger-drawer-root': ''
        },
        [
          mask,
          panel,
          h('div', {
            id: overlayHostId,
            class: 'contents',
            'data-tiger-overlay-host': ''
          })
        ]
      )

      return [
        anchor,
        renderVueOverlayOutlet(instanceId.value, root, portalTarget.value, false, mounted)
      ]
    }
  }
})

export default Drawer
