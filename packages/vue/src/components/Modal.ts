import {
  defineComponent,
  h,
  ref,
  PropType,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  useId,
  getCurrentInstance
} from 'vue'
import {
  acquireOverlayZ,
  classNames,
  coerceClassValue,
  mergeStyleValues,
  getModalContentClasses,
  clampSheetDragDistance,
  getGestureTouchPoint,
  prefersReducedMotion,
  resolveSheetReducedMotion,
  resolveSheetRelease,
  modalWrapperClasses,
  modalMaskClasses,
  getModalContainerClasses,
  modalHeaderClasses,
  modalTitleClasses,
  modalCloseButtonClasses,
  modalBodyClasses,
  modalDragStyle,
  modalFooterClasses,
  createDismissActionEvent,
  settleDismissAction,
  type DismissActionEvent,
  getModalLabels,
  mergeTigerLocale,
  shouldCloseOnMaskClick,
  resolveSwipeGesture,
  shouldRenderOverlay,
  isOverlayVisuallyHidden,
  whenOverlayTransitionEnds,
  canStartOverlaySwipeClose,
  isOverlayDragHandleEvent,
  clampOverlayDragOffset,
  OVERLAY_SWIPE_HANDLE_ATTR,
  createDocumentDragSession,
  type DocumentDragSession,
  type DocumentDragSessionEvent,
  type GesturePoint,
  type TigerLocale,
  type TigerLocaleModal,
  type ModalSize,
  OVERLAY_Z_INDEX,
  destroyAllConfirmModals,
  enqueueConfirmModal,
  getActiveFeedbackScope,
  type ConfirmModalInput,
  type ConfirmModalKind,
  isHTMLElement
} from '@expcat/tigercat-core'
import {
  closeIconViewBox,
  closeIconPathD,
  closeIconPathStrokeLinecap,
  closeIconPathStrokeLinejoin,
  closeIconPathStrokeWidth
} from '@expcat/tigercat-core/icons/common'

import { styleProp } from '../utils/style-prop'
import { Button } from './Button'
import { renderVueOverlayOutlet } from '../utils/overlay-outlet'
import { useTigerConfig } from './tiger-config'
import {
  useVueBodyScrollLock,
  useVueEscapeKey,
  useVueFocusTrap,
  useVueOverlayPortalTarget
} from '../utils/overlay'

export interface VueModalProps {
  open?: boolean
  size?: ModalSize
  width?: string | number
  title?: string
  closable?: boolean
  mask?: boolean
  maskClosable?: boolean
  keyboard?: boolean
  centered?: boolean
  mobileSheet?: boolean
  destroyOnClose?: boolean
  zIndex?: number
  className?: string
  style?: Record<string, unknown>
  closeAriaLabel?: string
  okText?: string
  cancelText?: string
  showDefaultFooter?: boolean
  draggable?: boolean
  initialFocus?: string
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleModal>
  showCancel?: boolean
}

export type ModalProps = VueModalProps

export const Modal = defineComponent({
  name: 'TigerModal',
  inheritAttrs: false,
  props: {
    /**
     * Whether the modal is open
     * @default false
     */
    open: {
      type: Boolean,
      default: false
    },
    /**
     * Modal size
     * @default 'md'
     */
    size: {
      type: String as PropType<ModalSize>,
      default: 'md' as ModalSize
    },
    /**
     * Custom width (overrides size)
     */
    width: {
      type: [String, Number] as PropType<string | number>,
      default: undefined
    },
    /**
     * Modal title
     */
    title: {
      type: String,
      default: undefined
    },
    /**
     * Whether to show the close button
     * @default true
     */
    closable: {
      type: Boolean,
      default: true
    },
    /**
     * Whether to show the mask (overlay)
     * @default true
     */
    mask: {
      type: Boolean,
      default: true
    },
    /**
     * Whether clicking the mask should close the modal
     * @default true
     */
    maskClosable: {
      type: Boolean,
      default: true
    },
    /**
     * Whether Escape closes the modal
     * @default true
     */
    keyboard: {
      type: Boolean,
      default: true
    },
    /**
     * Whether the modal should be centered vertically
     * @default false
     */
    centered: {
      type: Boolean,
      default: false
    },
    /**
     * Whether to render as a mobile bottom sheet below the md breakpoint
     * @default false
     */
    mobileSheet: {
      type: Boolean,
      default: false
    },
    /**
     * Whether to destroy the modal content when closed
     * @default false
     */
    destroyOnClose: {
      type: Boolean,
      default: false
    },
    /**
     * z-index of the modal
     * @default 1000
     */
    zIndex: {
      type: Number,
      default: undefined
    },
    /**
     * Custom class name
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
     * Custom inline style
     */
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    },

    /**
     * Close button aria-label. Defaults to locale.modal.closeAriaLabel (en-US Close).
     */
    closeAriaLabel: {
      type: String,
      default: undefined
    },

    /**
     * Default OK button text. Defaults to locale.modal.okText (en-US OK).
     */
    okText: {
      type: String,
      default: undefined
    },

    /**
     * Default Cancel button text. Defaults to locale.modal.cancelText (en-US Cancel).
     */
    cancelText: {
      type: String,
      default: undefined
    },

    /**
     * Show the cancel button in the default footer.
     * @default true
     */
    showCancel: {
      type: Boolean,
      default: true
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
      type: Object as PropType<Partial<TigerLocaleModal>>,
      default: undefined
    },

    /**
     * Whether to render a default footer when no `footer` slot is provided
     * @default false
     */
    showDefaultFooter: {
      type: Boolean,
      default: false
    },
    /**
     * Whether the modal is draggable by its header
     * @default false
     */
    draggable: {
      type: Boolean,
      default: false
    }
  },
  emits: ['update:open', 'close', 'cancel', 'ok', 'after-close'],
  setup(props, { slots, emit, attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const modalLabels = computed(() =>
      getModalLabels(mergedLocale.value, {
        ...props.labels,
        ...(props.closeAriaLabel ? { closeAriaLabel: props.closeAriaLabel } : {}),
        ...(props.okText
          ? { okText: props.okText }
          : props.locale?.modal?.okText
            ? { okText: props.locale.modal.okText }
            : props.locale?.common?.okText
              ? { okText: props.locale.common.okText }
              : {}),
        ...(props.cancelText
          ? { cancelText: props.cancelText }
          : props.locale?.modal?.cancelText
            ? { cancelText: props.locale.modal.cancelText }
            : props.locale?.common?.cancelText
              ? { cancelText: props.locale.common.cancelText }
              : {})
      })
    )

    const instanceId = ref(`tiger-modal-${useId()}`)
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
    const sheetOffset = ref(0)
    const stackedZ = ref<number | undefined>(undefined)
    let releaseOverlayZ: (() => void) | undefined
    let touchStartPoint: GesturePoint | null = null
    let touchCurrentPoint: GesturePoint | null = null
    let swipeAllowed = false

    const dragOffset = ref({ x: 0, y: 0 })
    const dragging = ref(false)
    let dragSession: DocumentDragSession | null = null

    const cleanupDragSession = () => {
      dragSession?.dispose()
      dragSession = null
    }

    const handleDragPointerDown = (e: PointerEvent) => {
      if (!props.draggable || e.button !== 0 || !isOverlayDragHandleEvent(e)) return
      e.preventDefault()
      const originX = dragOffset.value.x
      const originY = dragOffset.value.y
      const startRect = (
        dialogRef.value ?? (e.currentTarget as HTMLElement)
      ).getBoundingClientRect()
      const view = (e.currentTarget as HTMLElement | null)?.ownerDocument.defaultView
      const viewport = {
        width: view?.innerWidth ?? startRect.width,
        height: view?.innerHeight ?? startRect.height
      }
      cleanupDragSession()
      dragging.value = true
      let lastX = 0
      let lastY = 0
      const updateOffset = ({ deltaX, deltaY }: DocumentDragSessionEvent) => {
        if (deltaX === lastX && deltaY === lastY) return
        lastX = deltaX
        lastY = deltaY
        dragOffset.value = clampOverlayDragOffset(
          { x: originX, y: originY },
          { x: deltaX, y: deltaY },
          startRect,
          viewport
        )
      }
      dragSession = createDocumentDragSession({
        startX: e.clientX,
        startY: e.clientY,
        ownerDocument: (e.currentTarget as HTMLElement | null)?.ownerDocument,
        pointerId: e.pointerId,
        pointerTarget: e.currentTarget instanceof Element ? e.currentTarget : null,
        onMove: updateOffset,
        onEnd: (payload) => {
          if (!payload.cancelled) updateOffset(payload)
          dragSession = null
          dragging.value = false
        }
      })
    }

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
      emit('cancel')
      emit('close')
    }

    const confirming = ref(false)
    const vueInstance = getCurrentInstance()
    const handleOk = async () => {
      if (confirming.value) return
      const event = createDismissActionEvent()
      const raw = (vueInstance?.vnode.props as { onOk?: unknown } | null)?.onOk
      const handlers = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
        (handler): handler is (event: DismissActionEvent) => unknown =>
          typeof handler === 'function'
      )
      let result: unknown
      try {
        for (const handler of handlers) {
          const value = handler(event)
          if (result === undefined) result = value
        }
      } catch {
        return
      }
      if (event.defaultPrevented) return
      const pending =
        typeof result === 'object' &&
        result !== null &&
        typeof (result as Promise<unknown>).then === 'function'
      if (pending) confirming.value = true
      const outcome = await settleDismissAction(result, event)
      if (pending) confirming.value = false
      if (outcome !== 'close') return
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

    const resetTouchGesture = () => {
      touchStartPoint = null
      touchCurrentPoint = null
      swipeAllowed = false
      sheetOffset.value = 0
    }

    // The server renders the static OVERLAY_Z_INDEX fallback: registration
    // would never be released, as renderToString does not unmount. Register
    // after the first client render so hydration matches the server markup,
    // then whenever the inputs change.
    const syncStackZ = () => {
      releaseOverlayZ?.()
      releaseOverlayZ = undefined
      if (!props.open) {
        stackedZ.value = undefined
        return
      }
      if (props.zIndex !== undefined) {
        stackedZ.value = props.zIndex
        return
      }
      const layer = acquireOverlayZ()
      stackedZ.value = layer.zIndex
      releaseOverlayZ = layer.release
    }

    watch(() => [props.open, props.zIndex], syncStackZ)
    onMounted(syncStackZ)
    onBeforeUnmount(() => {
      releaseOverlayZ?.()
    })

    const handleTouchStart = (event: TouchEvent) => {
      callAttrHandler('onTouchstart', event)
      if (!props.open || !props.mobileSheet) return
      swipeAllowed = canStartOverlaySwipeClose({
        target: event.target,
        scrollContainer: bodyRef.value,
        closeDirection: 'down'
      })
      const point = getGestureTouchPoint(event.touches)
      touchStartPoint = point
      touchCurrentPoint = point
    }

    const handleTouchMove = (event: TouchEvent) => {
      callAttrHandler('onTouchmove', event)
      if (!touchStartPoint) return

      const point = getGestureTouchPoint(event.touches)
      if (point && touchStartPoint && swipeAllowed && props.mobileSheet) {
        touchCurrentPoint = point
        sheetOffset.value = clampSheetDragDistance(point.y - touchStartPoint.y)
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
      const distance = sheetOffset.value
      const size = dialogRef.value?.offsetHeight ?? 0
      resetTouchGesture()

      if (!allowed || !props.mobileSheet) return
      const release = resolveSheetRelease(
        distance || clampSheetDragDistance(gesture?.deltaY ?? 0),
        size
      )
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
      cleanupDragSession()
    })

    watch(
      () => props.open,
      (nextVisible, previousVisible, onCleanup) => {
        if (nextVisible) {
          hasOpened.value = true
          leaving.value = false
          return
        }
        cleanupDragSession()
        dragOffset.value = { x: 0, y: 0 }
        if (!previousVisible) return
        leaving.value = true
        onCleanup(
          whenOverlayTransitionEnds(dialogRef.value, () => {
            leaving.value = false
            emit('after-close')
          })
        )
      }
    )

    const contentClasses = computed(() => {
      return getModalContentClasses(props.size, props.className, props.mobileSheet)
    })

    const containerClasses = computed(() => {
      return getModalContainerClasses(props.centered)
    })

    const CloseIcon = h(
      'svg',
      {
        class: 'h-5 w-5',
        xmlns: 'http://www.w3.org/2000/svg',
        fill: 'none',
        viewBox: closeIconViewBox,
        stroke: 'currentColor',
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

    return () => {
      const anchor = h('span', { ref: anchorRef, hidden: true })
      if (!shouldRender.value) {
        return anchor
      }

      const forwardedAttrs = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')
      )

      const ariaLabelledbyFromAttrs =
        typeof attrs['aria-labelledby'] === 'string'
          ? (attrs['aria-labelledby'] as string)
          : undefined

      const hasTitle = Boolean(props.title || slots.title)
      const ariaLabelledby = ariaLabelledbyFromAttrs ?? (hasTitle ? titleId.value : undefined)
      const ariaLabelFromAttrs =
        typeof attrs['aria-label'] === 'string' ? (attrs['aria-label'] as string) : undefined
      const ariaLabel =
        ariaLabelFromAttrs ?? (hasTitle ? undefined : modalLabels.value.dialogAriaLabel)
      const bodyId = `${instanceId.value}-body`
      const overlayHostId = `${instanceId.value}-overlay-host`

      const mergedClass = classNames(contentClasses.value, coerceClassValue(attrs.class))

      const widthStyle = props.width
        ? {
            width: typeof props.width === 'number' ? `${props.width}px` : props.width,
            maxWidth: '100%'
          }
        : undefined
      const mergedStyle = mergeStyleValues(attrs.style, props.style, widthStyle)
      const dragStyle =
        props.draggable && (dragOffset.value.x !== 0 || dragOffset.value.y !== 0)
          ? { transform: `translate(${dragOffset.value.x}px, ${dragOffset.value.y}px)` }
          : sheetOffset.value > 0
            ? { transform: `translate3d(0, ${sheetOffset.value}px, 0)`, transitionDuration: '0ms' }
            : undefined
      const finalStyle = mergeStyleValues(
        mergedStyle,
        dragStyle,
        dragging.value ? modalDragStyle : undefined
      )

      const header =
        props.title || slots.title || props.closable
          ? h(
              'div',
              {
                class: modalHeaderClasses,
                [OVERLAY_SWIPE_HANDLE_ATTR]: '',
                onPointerdown: props.draggable ? handleDragPointerDown : undefined,
                ...styleProp(
                  props.draggable
                    ? `cursor: ${dragging.value ? 'grabbing' : 'grab'}; user-select: none; touch-action: none`
                    : undefined
                )
              },
              [
                props.title || slots.title
                  ? h(
                      'h3',
                      {
                        id: titleId.value,
                        class: modalTitleClasses
                      },
                      slots.title ? slots.title() : props.title
                    )
                  : null,
                props.closable
                  ? h(
                      'button',
                      {
                        type: 'button',
                        class: modalCloseButtonClasses,
                        onClick: handleClose,
                        'aria-label': modalLabels.value.closeAriaLabel,
                        ref: closeButtonRef
                      },
                      CloseIcon
                    )
                  : null
              ]
            )
          : null

      const body = slots.default
        ? h(
            'div',
            {
              class: modalBodyClasses,
              ref: bodyRef,
              id: bodyId,
              'data-tiger-modal-body': ''
            },
            slots.default()
          )
        : null

      const footer = slots.footer
        ? h(
            'div',
            { class: modalFooterClasses, 'data-tiger-modal-footer': '' },
            slots.footer({ ok: handleOk, cancel: handleClose })
          )
        : props.showDefaultFooter
          ? h('div', { class: modalFooterClasses, 'data-tiger-modal-footer': '' }, [
              props.showCancel
                ? h(
                    Button,
                    { variant: 'secondary', onClick: handleClose },
                    {
                      default: () => modalLabels.value.cancelText
                    }
                  )
                : null,
              h(
                Button,
                { onClick: handleOk, loading: confirming.value, disabled: confirming.value },
                {
                  default: () => modalLabels.value.okText
                }
              )
            ])
          : null

      const renderedWrapper = h(
        'div',
        {
          class: modalWrapperClasses,
          ref: rootRef,
          style: { zIndex: props.zIndex ?? stackedZ.value ?? OVERLAY_Z_INDEX.modal },
          hidden: isOverlayVisuallyHidden(props.open, leaving.value),
          'aria-hidden': !props.open ? 'true' : undefined,
          'data-tiger-overlay-layer': '',
          'data-tiger-modal-root': ''
        },
        [
          props.mask &&
            h('div', {
              class: classNames(modalMaskClasses, props.open ? 'opacity-100' : 'opacity-0'),
              'aria-hidden': 'true',
              'data-tiger-modal-mask': '',
              onClick: handleMaskClick
            }),
          h(
            'div',
            {
              class: containerClasses.value
            },
            [
              h(
                'div',
                {
                  ...(forwardedAttrs as Record<string, unknown>),
                  class: mergedClass,
                  ...styleProp(finalStyle),
                  role: 'dialog',
                  'aria-modal': 'true',
                  'aria-labelledby': ariaLabelledby,
                  'aria-label': ariaLabel,
                  'aria-describedby': slots.default ? bodyId : undefined,
                  'aria-owns': overlayHostId,
                  tabindex: -1,
                  ref: dialogRef,
                  onTouchstart: handleTouchStart,
                  onTouchmove: handleTouchMove,
                  onTouchend: handleTouchEnd,
                  onTouchcancel: handleTouchCancel,
                  'data-tiger-modal': ''
                },
                [header, body, footer]
              )
            ]
          ),
          h('div', {
            id: overlayHostId,
            class: 'contents',
            'data-tiger-overlay-host': ''
          })
        ]
      )

      return [
        anchor,
        renderVueOverlayOutlet(
          instanceId.value,
          renderedWrapper,
          portalTarget.value,
          false,
          mounted
        )
      ]
    }
  }
})

function openModal(kind: ConfirmModalKind, input: ConfirmModalInput = {}) {
  return enqueueConfirmModal(getActiveFeedbackScope(), { ...input, kind })
}

export function confirmModal(input: ConfirmModalInput = {}) {
  return openModal('confirm', input)
}

export function infoModal(input: ConfirmModalInput = {}) {
  return openModal('info', input)
}

export function successModal(input: ConfirmModalInput = {}) {
  return openModal('success', input)
}

export function warningModal(input: ConfirmModalInput = {}) {
  return openModal('warning', input)
}

export function errorModal(input: ConfirmModalInput = {}) {
  return openModal('error', input)
}

export function destroyAllModals(): void {
  destroyAllConfirmModals(getActiveFeedbackScope())
}

export default Modal
