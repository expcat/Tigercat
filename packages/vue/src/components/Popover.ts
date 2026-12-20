import { defineComponent, computed, h, PropType, ref, useId, watch } from 'vue'
import { useTooltipDelayGroup } from '../utils/tooltip-delay'
import { usePopup } from '../utils/use-popup'
import { renderVueOverlayTeleport } from '../utils/overlay'
import { assignOverlayTriggerRef, renderOverlayTrigger } from '../utils/overlay-trigger'
import {
  classNames,
  coerceClassValue,
  devWarn,
  getOverlayTriggerAria,
  getPopoverContainerClasses,
  getPopoverContentClasses,
  getPopoverContentStyle,
  getPopoverTriggerClasses,
  resolvePopoverWidth,
  getArrowStyles,
  getOverlayArrowClasses,
  POPOVER_TITLE_CLASSES,
  POPOVER_TEXT_CLASSES,
  type PopoverTrigger,
  type FloatingPlacement,
  type StyleValue
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'

export interface VuePopoverProps {
  open?: boolean
  defaultOpen?: boolean
  title?: string
  content?: string
  trigger?: PopoverTrigger
  placement?: FloatingPlacement
  disabled?: boolean
  width?: number | string
  ariaLabel?: string
  showDelay?: number
  hideDelay?: number
  offset?: number
  closeOnScroll?: boolean
  asChild?: boolean
  className?: string
  style?: StyleValue
}

export type PopoverProps = VuePopoverProps

export const Popover = defineComponent({
  name: 'TigerPopover',
  inheritAttrs: false,
  props: {
    open: { type: Boolean, default: undefined },
    defaultOpen: { type: Boolean, default: false },
    title: { type: String, default: undefined },
    content: { type: String, default: undefined },
    trigger: { type: String as PropType<PopoverTrigger>, default: 'click' as PopoverTrigger },
    placement: { type: String as PropType<FloatingPlacement>, default: 'top' as FloatingPlacement },
    disabled: { type: Boolean, default: false },
    width: { type: [Number, String], default: undefined },
    ariaLabel: { type: String, default: undefined },
    showDelay: { type: Number, default: undefined },
    hideDelay: { type: Number, default: undefined },
    offset: { type: Number, default: 8 },
    closeOnScroll: { type: Boolean, default: false },
    asChild: { type: Boolean, default: false },
    className: { type: String, default: undefined },
    style: { type: [String, Object, Array] as PropType<StyleValue>, default: undefined }
  },
  emits: ['update:open', 'open-change'],
  setup(props, { slots, emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const delayGroup = useTooltipDelayGroup()
    const arrowRef = ref<HTMLElement | null>(null)

    const {
      currentVisible,
      setVisible,
      containerRef,
      triggerRef,
      floatingRef,
      floatingStyles,
      floatingClasses,
      actualPlacement,
      positioned,
      overlayTarget,
      triggerHandlers,
      arrowX,
      arrowY
    } = usePopup({
      props,
      emit,
      arrowRef,
      getSkipShowDelay: () => delayGroup?.shouldSkip() ?? false,
      onShown: () => delayGroup?.noteOpen()
    })

    if (typeof window !== 'undefined') {
      watch(
        () => props.closeOnScroll && currentVisible.value,
        (enabled, _previous, onCleanup) => {
          if (!enabled) return
          const onScroll = () => setVisible(false)
          window.addEventListener('scroll', onScroll, true)
          onCleanup(() => window.removeEventListener('scroll', onScroll, true))
        },
        { immediate: true, flush: 'sync' }
      )
    }

    watch(
      () => [props.width, props.title, props.ariaLabel, slots.title] as const,
      () => {
        const resolved = resolvePopoverWidth(props.width)
        if (resolved.invalid) {
          devWarn(
            'popover.width',
            `[Tigercat] Popover width ${String(props.width)} is not a positive pixel count or a CSS length. The default max-width is used.`
          )
        }
        if (!props.title && !slots.title && !props.ariaLabel) {
          devWarn(
            'popover.name',
            '[Tigercat] Popover has no title or aria-label. Pass a short ariaLabel; the body is only the description.'
          )
        }
      },
      { immediate: true }
    )

    const popoverId = `tiger-popover-${useId()}`
    const titleId = `${popoverId}-title`
    const contentId = `${popoverId}-content`

    const containerClasses = computed(() =>
      classNames(getPopoverContainerClasses(), props.className, coerceClassValue(attrsRecord.class))
    )
    const triggerClasses = computed(() => getPopoverTriggerClasses(props.disabled))
    const hasCustomWidth = computed(() => Boolean(getPopoverContentStyle(props.width)))
    const contentClasses = computed(() => getPopoverContentClasses(hasCustomWidth.value))
    const contentStyle = computed(() => getPopoverContentStyle(props.width))
    const arrowClasses = computed(() => getOverlayArrowClasses(actualPlacement.value))
    const arrowStyle = computed(() =>
      getArrowStyles(actualPlacement.value, { x: arrowX.value, y: arrowY.value })
    )

    return () => {
      const triggerSlotContent = slots.trigger
        ? slots.trigger({ open: currentVisible.value })
        : slots.default?.()
      if (!triggerSlotContent || triggerSlotContent.length === 0) return null

      const {
        class: _class,
        style: _style,
        ...restAttrs
      } = attrsRecord as { class?: unknown; style?: unknown } & Record<string, unknown>

      const hasTitle = Boolean(props.title || slots.title)
      const hasContent = Boolean(props.content || slots.content)
      const triggerAria = getOverlayTriggerAria({
        kind: 'dialog',
        open: currentVisible.value,
        controlsId: popoverId,
        disabled: props.disabled
      })

      return h(
        'div',
        {
          ...restAttrs,
          ref: containerRef,
          class: containerClasses.value,
          ...styleProp(props.style)
        },
        [
          renderOverlayTrigger({
            asChild: props.asChild,
            child: triggerSlotContent.length === 1 ? triggerSlotContent[0] : triggerSlotContent,
            setTriggerRef: (el) => assignOverlayTriggerRef(triggerRef, el),
            className: props.asChild ? undefined : triggerClasses.value,
            disabled: props.disabled,
            aria: triggerAria,
            handlers: triggerHandlers.value
          }),
          currentVisible.value
            ? renderVueOverlayTeleport(
                h(
                  'div',
                  {
                    ref: floatingRef,
                    class: floatingClasses.value,
                    style: floatingStyles.value,
                    'data-positioned': positioned.value,
                    'aria-hidden': false
                  },
                  [
                    h('div', { class: 'relative' }, [
                      h('span', {
                        ref: arrowRef,
                        'data-tiger-floating-arrow': '',
                        class: arrowClasses.value,
                        style: arrowStyle.value,
                        'aria-hidden': 'true'
                      }),
                      h(
                        'div',
                        {
                          id: popoverId,
                          role: 'dialog',
                          'aria-modal': 'false',
                          'aria-label': hasTitle ? undefined : props.ariaLabel,
                          'aria-labelledby': hasTitle ? titleId : undefined,
                          'aria-describedby': hasContent ? contentId : undefined,
                          class: contentClasses.value,
                          ...styleProp(contentStyle.value)
                        },
                        [
                          hasTitle &&
                            h(
                              'div',
                              { id: titleId, class: POPOVER_TITLE_CLASSES },
                              slots.title ? slots.title() : props.title
                            ),
                          hasContent &&
                            h(
                              'div',
                              { id: contentId, class: POPOVER_TEXT_CLASSES },
                              slots.content ? slots.content() : props.content
                            )
                        ].filter(Boolean)
                      )
                    ])
                  ]
                ),
                overlayTarget.value
              )
            : null
        ]
      )
    }
  }
})

export default Popover
